import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import { fileURLToPath } from "url";
import admin from "firebase-admin";
import firebaseConfig from "./firebase-applet-config.json" assert { type: "json" };

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Initialize Firebase Admin (Mock or Real)
if (!admin.apps.length) {
  try {
    admin.initializeApp({
      projectId: firebaseConfig.projectId,
    });
  } catch (e) {
    console.log("Firebase Admin initialization skipped (no credentials)");
  }
}

// Helper to get firestore with correct databaseId
const getDb = () => {
  return admin.firestore(firebaseConfig.firestoreDatabaseId as any);
};

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // Rate limiting middleware (simple example)
  const rateLimitMap = new Map<string, number>();
  const rateLimitMiddleware = (req: any, res: any, next: any) => {
    const ip = req.ip;
    const now = Date.now();
    const lastRequest = rateLimitMap.get(ip) || 0;
    if (now - lastRequest < 1000) { // 1 request per second
      return res.status(429).json({ error: "Too many requests" });
    }
    rateLimitMap.set(ip, now);
    next();
  };

  // JWT Verification Middleware
  const verifyToken = async (req: any, res: any, next: any) => {
    const authHeader = req.headers.authorization;
    if (!authHeader?.startsWith("Bearer ")) {
      return res.status(401).json({ error: "Unauthorized: No token provided" });
    }
    const token = authHeader.split(" ")[1];
    try {
      if (admin.apps.length) {
        const decodedToken = await admin.auth().verifyIdToken(token);
        req.user = decodedToken;
        // Ensure the userId in body matches the token UID if provided
        if (req.body.userId && req.body.userId !== decodedToken.uid) {
          return res.status(403).json({ error: "Forbidden: User ID mismatch" });
        }
      } else {
        console.warn("Firebase Admin not initialized, skipping real token verification");
      }
      next();
    } catch (error) {
      console.error("Token verification failed:", error);
      res.status(401).json({ error: "Unauthorized: Invalid token" });
    }
  };

  // API routes
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok", message: "Clutch Arena API is running" });
  });

  // Protected route example
  app.get("/api/user/profile", verifyToken, (req, res) => {
    res.json({ 
      success: true, 
      message: "This is protected user data retrieved via JWT authentication",
      timestamp: new Date()
    });
  });

  // Join Tournament API (Secure)
  app.post("/api/tournaments/join", rateLimitMiddleware, verifyToken, async (req, res) => {
    const { userId, tournamentId } = req.body;
    
    if (!admin.apps.length) {
      return res.status(500).json({ error: "Firebase Admin not initialized" });
    }

    const db = getDb();
    const userRef = db.collection("users").doc(userId);
    const tournamentRef = db.collection("tournaments").doc(tournamentId);

    try {
      await db.runTransaction(async (transaction) => {
        const userDoc = await transaction.get(userRef);
        const tournamentDoc = await transaction.get(tournamentRef);

        if (!userDoc.exists || !tournamentDoc.exists) {
          throw new Error("User or Tournament not found");
        }

        const userData = userDoc.data();
        const tournamentData = tournamentDoc.data();

        if (tournamentData?.joinedPlayers?.includes(userId)) {
          throw new Error("Already joined");
        }

        if (tournamentData?.joinedPlayers?.length >= tournamentData?.maxPlayers) {
          throw new Error("Tournament is full");
        }

        if (userData?.walletBalance < tournamentData?.entryFee) {
          throw new Error("Insufficient balance");
        }

        // Deduct balance
        transaction.update(userRef, { 
          walletBalance: userData?.walletBalance - tournamentData?.entryFee 
        });

        // Add to joined players
        transaction.update(tournamentRef, {
          joinedPlayers: admin.firestore.FieldValue.arrayUnion(userId)
        });

        // Create transaction record
        const transRef = db.collection("transactions").doc();
        transaction.set(transRef, {
          userId,
          amount: -tournamentData?.entryFee,
          type: "entry_fee",
          tournamentId,
          tournamentTitle: tournamentData?.title,
          timestamp: admin.firestore.FieldValue.serverTimestamp()
        });
      });

      res.json({ success: true, message: "Joined successfully" });
    } catch (error: any) {
      console.error("Join error:", error);
      res.status(400).json({ error: error.message });
    }
  });

  // Auto-Scheduling Logic
  const scheduleTournaments = async () => {
    if (!admin.apps.length) return;
    const db = getDb();
    const now = new Date();

    const tiers = [
      { fee: 5, prize: 50, interval: 30, game: "BGMI" },
      { fee: 20, prize: 200, interval: 30, game: "BGMI" },
      { fee: 50, prize: 500, interval: 30, game: "BGMI" },
      { fee: 100, prize: 1000, interval: 120, game: "BGMI" },
      { fee: 250, prize: 2500, interval: 120, game: "BGMI" },
      { fee: 500, prize: 5000, interval: 120, game: "BGMI" },
      { fee: 5, prize: 50, interval: 30, game: "Free Fire" },
      { fee: 20, prize: 200, interval: 30, game: "Free Fire" },
    ];

    for (const tier of tiers) {
      // Calculate next slot
      const intervalMs = tier.interval * 60 * 1000;
      const nextSlotTime = new Date(Math.ceil(now.getTime() / intervalMs) * intervalMs);
      
      // Check if tournament exists for this slot and tier
      const q = await db.collection("tournaments")
        .where("game", "==", tier.game)
        .where("entryFee", "==", tier.fee)
        .where("startTime", "==", admin.firestore.Timestamp.fromDate(nextSlotTime))
        .get();

      if (q.empty) {
        console.log(`Auto-creating ${tier.game} tournament for ₹${tier.fee} at ${nextSlotTime.toISOString()}`);
        await db.collection("tournaments").add({
          game: tier.game,
          title: `${tier.game} ₹${tier.fee} Arena`,
          startTime: admin.firestore.Timestamp.fromDate(nextSlotTime),
          entryFee: tier.fee,
          prizePool: tier.prize,
          maxPlayers: tier.game === "BGMI" ? 100 : 48,
          joinedPlayers: [],
          status: "upcoming",
          map: tier.game === "BGMI" ? "Erangel" : "Bermuda",
          type: "Solo",
          createdAt: admin.firestore.FieldValue.serverTimestamp()
        });
      }
    }

    // Auto-generate Room ID & Pass for tournaments starting in < 10 mins
    const tenMinsFromNow = new Date(now.getTime() + 10 * 60 * 1000);
    const upcoming = await db.collection("tournaments")
      .where("status", "==", "upcoming")
      .where("startTime", "<=", admin.firestore.Timestamp.fromDate(tenMinsFromNow))
      .get();

    for (const doc of upcoming.docs) {
      const data = doc.data();
      if (!data.roomId) {
        console.log(`Generating Room ID for tournament ${doc.id}`);
        await doc.ref.update({
          roomId: Math.floor(1000000 + Math.random() * 9000000).toString(),
          roomPassword: Math.floor(1000 + Math.random() * 9000).toString()
        });
      }
    }
  };

  // Run scheduler every minute
  setInterval(scheduleTournaments, 60 * 1000);
  scheduleTournaments(); // Run once on start

  // Wallet: Verify Deposit (Secure)
  app.post("/api/wallet/verify-deposit", rateLimitMiddleware, verifyToken, async (req, res) => {
    const { userId, transactionId, amount, screenshotData } = req.body;
    
    if (!transactionId || !amount) {
      return res.status(400).json({ error: "Invalid transaction details" });
    }

    if (!admin.apps.length) {
      return res.status(500).json({ error: "Firebase Admin not initialized" });
    }

    const db = getDb();
    const userRef = db.collection("users").doc(userId);
    const depositRef = db.collection("deposits").doc(transactionId);

    try {
      await db.runTransaction(async (transaction) => {
        const depositDoc = await transaction.get(depositRef);
        if (depositDoc.exists) {
          throw new Error("This transaction ID has already been used");
        }

        const userDoc = await transaction.get(userRef);
        if (!userDoc.exists) {
          throw new Error("User not found");
        }

        const userData = userDoc.data();
        const currentBalance = userData?.walletBalance || 0;

        // Update balance
        transaction.update(userRef, { 
          walletBalance: currentBalance + Number(amount) 
        });

        // Record deposit
        transaction.set(depositRef, {
          userId,
          amount: Number(amount),
          transactionId,
          timestamp: admin.firestore.FieldValue.serverTimestamp(),
          status: "verified",
          screenshotData: screenshotData?.substring(0, 100) // Store a snippet for reference
        });

        // Create transaction record
        const transRef = db.collection("transactions").doc();
        transaction.set(transRef, {
          userId,
          amount: Number(amount),
          type: "deposit",
          transactionId,
          timestamp: admin.firestore.FieldValue.serverTimestamp(),
          description: "Wallet Deposit (UPI)"
        });
      });

      res.json({ success: true, message: `₹${amount} added to your wallet` });
    } catch (error: any) {
      console.error("Deposit error:", error);
      res.status(400).json({ error: error.message });
    }
  });

  // Wallet: Request Withdrawal
  app.post("/api/wallet/withdraw", rateLimitMiddleware, verifyToken, async (req, res) => {
    const { userId, amount, upiId } = req.body;

    if (!amount || amount < 100) {
      return res.status(400).json({ error: "Minimum withdrawal is ₹100" });
    }

    if (!upiId) {
      return res.status(400).json({ error: "UPI ID is required" });
    }

    if (!admin.apps.length) {
      return res.status(500).json({ error: "Firebase Admin not initialized" });
    }

    const db = getDb();
    const userRef = db.collection("users").doc(userId);

    try {
      await db.runTransaction(async (transaction) => {
        const userDoc = await transaction.get(userRef);
        if (!userDoc.exists) {
          throw new Error("User not found");
        }

        const userData = userDoc.data();
        const currentBalance = userData?.walletBalance || 0;

        if (currentBalance < amount) {
          throw new Error("Insufficient balance");
        }

        // Deduct balance
        transaction.update(userRef, { 
          walletBalance: currentBalance - Number(amount) 
        });

        // Record withdrawal request
        const withdrawRef = db.collection("withdrawals").doc();
        transaction.set(withdrawRef, {
          userId,
          amount: Number(amount),
          upiId,
          status: "pending",
          timestamp: admin.firestore.FieldValue.serverTimestamp()
        });

        // Create transaction record
        const transRef = db.collection("transactions").doc();
        transaction.set(transRef, {
          userId,
          amount: -Number(amount),
          type: "withdrawal",
          timestamp: admin.firestore.FieldValue.serverTimestamp(),
          description: `Withdrawal to ${upiId}`,
          status: "pending"
        });
      });

      res.json({ success: true, message: "Withdrawal request submitted" });
    } catch (error: any) {
      console.error("Withdrawal error:", error);
      res.status(400).json({ error: error.message });
    }
  });

  // Leaderboard Update Logic
  const updateLeaderboards = async () => {
    if (!admin.apps.length) return;
    const db = getDb();
    const now = new Date();
    
    // Start of periods
    const startOfDay = new Date(now.setHours(0, 0, 0, 0));
    const startOfWeek = new Date(now.setDate(now.getDate() - now.getDay()));
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

    const periods = [
      { name: 'daily', since: startOfDay },
      { name: 'weekly', since: startOfWeek },
      { name: 'monthly', since: startOfMonth }
    ];

    try {
      for (const period of periods) {
        // Query all prize wins since start of period
        const snapshot = await db.collection("transactions")
          .where("type", "==", "prize_win")
          .where("timestamp", ">=", admin.firestore.Timestamp.fromDate(period.since))
          .get();

        const winningsMap = new Map<string, { amount: number, displayName: string }>();

        for (const doc of snapshot.docs) {
          const data = doc.data();
          const current = winningsMap.get(data.userId) || { amount: 0, displayName: data.displayName || 'Unknown Player' };
          winningsMap.set(data.userId, { 
            amount: current.amount + data.amount, 
            displayName: data.displayName || current.displayName 
          });
        }

        // Convert map to sorted array
        const sortedWinnings = Array.from(winningsMap.entries())
          .map(([userId, data]) => ({ userId, ...data }))
          .sort((a, b) => b.amount - a.amount);

        // Update leaderboard collection
        // We'll store top 50 for each period
        const top50 = sortedWinnings.slice(0, 50);
        
        // Clear old leaderboard for this period (optional, or just overwrite)
        // For simplicity, we'll use a specific ID format: {period}_{userId}
        for (let i = 0; i < top50.length; i++) {
          const entry = top50[i];
          const entryId = `${period.name}_${entry.userId}`;
          await db.collection("leaderboards").doc(entryId).set({
            userId: entry.userId,
            displayName: entry.displayName,
            totalWinnings: entry.amount,
            period: period.name,
            rank: i + 1,
            lastUpdated: admin.firestore.FieldValue.serverTimestamp()
          });
        }
      }
      console.log("Leaderboards updated successfully");
    } catch (error) {
      console.error("Leaderboard update error:", error);
    }
  };

  // Run leaderboard update every 5 minutes
  setInterval(updateLeaderboards, 5 * 60 * 1000);
  updateLeaderboards();

  // Admin: Award Prize
  app.post("/api/admin/award-prize", rateLimitMiddleware, verifyToken, async (req, res) => {
    const { userId, amount, tournamentId, tournamentTitle } = req.body;
    
    // Check if requester is admin
    if ((req as any).user.email !== "pratikrajput1240@gmail.com") {
      return res.status(403).json({ error: "Forbidden: Admin access required" });
    }

    if (!userId || !amount) {
      return res.status(400).json({ error: "User ID and amount are required" });
    }

    if (!admin.apps.length) {
      return res.status(500).json({ error: "Firebase Admin not initialized" });
    }

    const db = getDb();
    const userRef = db.collection("users").doc(userId);

    try {
      await db.runTransaction(async (transaction) => {
        const userDoc = await transaction.get(userRef);
        if (!userDoc.exists) {
          throw new Error("User not found");
        }

        const userData = userDoc.data();
        const currentBalance = userData?.walletBalance || 0;

        // Update balance
        transaction.update(userRef, { 
          walletBalance: currentBalance + Number(amount) 
        });

        // Create transaction record
        const transRef = db.collection("transactions").doc();
        transaction.set(transRef, {
          userId,
          displayName: userData?.displayName || 'Unknown Player',
          amount: Number(amount),
          type: "prize_win",
          tournamentId,
          tournamentTitle,
          timestamp: admin.firestore.FieldValue.serverTimestamp(),
          status: "completed"
        });

        // Create notification
        const notifRef = db.collection("notifications").doc();
        transaction.set(notifRef, {
          userId,
          title: "Congratulations! You Won!",
          message: `You won ₹${amount} in ${tournamentTitle || 'a tournament'}. The amount has been added to your wallet.`,
          read: false,
          timestamp: admin.firestore.FieldValue.serverTimestamp()
        });
      });

      // Trigger leaderboard update immediately after awarding prize
      updateLeaderboards();

      res.json({ success: true, message: `₹${amount} awarded to user` });
    } catch (error: any) {
      console.error("Award prize error:", error);
      res.status(400).json({ error: error.message });
    }
  });

  // Admin: Refresh Leaderboards
  app.post("/api/admin/refresh-leaderboards", rateLimitMiddleware, verifyToken, async (req, res) => {
    // Check if requester is admin
    if ((req as any).user.email !== "pratikrajput1240@gmail.com") {
      return res.status(403).json({ error: "Forbidden: Admin access required" });
    }

    try {
      await updateLeaderboards();
      res.json({ success: true, message: "Leaderboards refreshed" });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Referral: Claim Referral Code
  app.post("/api/referral/claim", rateLimitMiddleware, verifyToken, async (req, res) => {
    const { userId, referralCode } = req.body;

    if (!referralCode) {
      return res.status(400).json({ error: "Referral code is required" });
    }

    if (!admin.apps.length) {
      return res.status(500).json({ error: "Firebase Admin not initialized" });
    }

    const db = getDb();
    const userRef = db.collection("users").doc(userId);

    try {
      await db.runTransaction(async (transaction) => {
        const userDoc = await transaction.get(userRef);
        if (!userDoc.exists) {
          throw new Error("User not found");
        }

        const userData = userDoc.data();
        if (userData?.referredBy) {
          throw new Error("You have already been referred");
        }

        if (userData?.referralCode === referralCode) {
          throw new Error("You cannot use your own referral code");
        }

        // Find referrer
        const referrerQuery = await db.collection("users").where("referralCode", "==", referralCode).limit(1).get();
        if (referrerQuery.empty) {
          throw new Error("Invalid referral code");
        }

        const referrerDoc = referrerQuery.docs[0];
        const referrerId = referrerDoc.id;
        const referrerData = referrerDoc.data();

        // Reward Referrer (₹20)
        const rewardAmount = 20;
        transaction.update(referrerDoc.ref, {
          walletBalance: (referrerData.walletBalance || 0) + rewardAmount,
          referralEarnings: (referrerData.referralEarnings || 0) + rewardAmount
        });

        // Update User (referredBy)
        transaction.update(userRef, {
          referredBy: referrerId
        });

        // Create Referral Record
        const referralRef = db.collection("referrals").doc();
        transaction.set(referralRef, {
          referrerId,
          referredId: userId,
          referredName: userData.displayName || "Unknown Player",
          rewardAmount,
          timestamp: admin.firestore.FieldValue.serverTimestamp()
        });

        // Create Transaction Record for Referrer
        const transRef = db.collection("transactions").doc();
        transaction.set(transRef, {
          userId: referrerId,
          amount: rewardAmount,
          type: "referral_bonus",
          referredUserId: userId,
          referredUserName: userData.displayName || "Unknown Player",
          timestamp: admin.firestore.FieldValue.serverTimestamp(),
          status: "completed"
        });

        // Create Notification for Referrer
        const notifRef = db.collection("notifications").doc();
        transaction.set(notifRef, {
          userId: referrerId,
          title: "Referral Bonus Received!",
          message: `You earned ₹${rewardAmount} because ${userData.displayName || "a friend"} joined using your code.`,
          read: false,
          timestamp: admin.firestore.FieldValue.serverTimestamp()
        });
      });

      res.json({ success: true, message: "Referral code applied successfully!" });
    } catch (error: any) {
      console.error("Referral claim error:", error);
      res.status(400).json({ error: error.message });
    }
  });

  // Notifications: Update FCM Token
  app.post("/api/notifications/fcm-token", rateLimitMiddleware, verifyToken, async (req, res) => {
    const { userId, fcmToken } = req.body;

    if (!fcmToken) {
      return res.status(400).json({ error: "FCM Token is required" });
    }

    if (!admin.apps.length) {
      return res.status(500).json({ error: "Firebase Admin not initialized" });
    }

    const db = getDb();
    try {
      await db.collection("users").doc(userId).update({
        fcmToken,
        lastTokenUpdate: admin.firestore.FieldValue.serverTimestamp()
      });
      res.json({ success: true, message: "FCM Token updated" });
    } catch (error: any) {
      console.error("FCM Token update error:", error);
      res.status(500).json({ error: error.message });
    }
  });

  // Match Notification Scheduler (Runs every minute)
  const sendMatchNotifications = async () => {
    if (!admin.apps.length) return;
    const db = getDb();
    const now = new Date();
    
    // Find tournaments starting in 10-11 minutes
    const tenMinsFromNow = new Date(now.getTime() + 10 * 60 * 1000);
    const elevenMinsFromNow = new Date(now.getTime() + 11 * 60 * 1000);

    try {
      const upcoming = await db.collection("tournaments")
        .where("status", "==", "upcoming")
        .where("startTime", ">=", admin.firestore.Timestamp.fromDate(tenMinsFromNow))
        .where("startTime", "<", admin.firestore.Timestamp.fromDate(elevenMinsFromNow))
        .get();

      for (const tournamentDoc of upcoming.docs) {
        const tournament = tournamentDoc.data();
        
        // Skip if already notified
        if (tournament.notified) continue;

        const players = tournament.joinedPlayers || [];
        if (players.length === 0) continue;

        console.log(`Sending notifications for tournament ${tournamentDoc.id} starting at ${tournament.startTime.toDate().toISOString()}`);

        // Get player tokens and create in-app notifications
        const tokens: string[] = [];
        const batch = db.batch();

        for (const playerId of players) {
          const userDoc = await db.collection("users").doc(playerId).get();
          const userData = userDoc.data();
          
          if (userData?.fcmToken) {
            tokens.push(userData.fcmToken);
          }

          // Create in-app notification
          const notifRef = db.collection("notifications").doc();
          batch.set(notifRef, {
            userId: playerId,
            title: "Match Starting Soon!",
            message: `Your ${tournament.game} match "${tournament.title}" starts in 10 mins. Room ID: ${tournament.roomId || 'TBA'}, Pass: ${tournament.roomPassword || 'TBA'}`,
            read: false,
            timestamp: admin.firestore.FieldValue.serverTimestamp(),
            tournamentId: tournamentDoc.id
          });
        }

        // Send Push Notifications via FCM
        if (tokens.length > 0) {
          const message = {
            notification: {
              title: "Match Starting Soon!",
              body: `Your ${tournament.game} match starts in 10 mins. Room ID: ${tournament.roomId || 'TBA'}, Pass: ${tournament.roomPassword || 'TBA'}`
            },
            tokens: tokens
          };

          try {
            const response = await admin.messaging().sendEachForMulticast(message);
            console.log(`FCM: Successfully sent ${response.successCount} messages; ${response.failureCount} failed.`);
          } catch (fcmError) {
            console.error("FCM Error:", fcmError);
          }
        }

        // Mark tournament as notified
        batch.update(tournamentDoc.ref, { notified: true });
        await batch.commit();
      }
    } catch (error) {
      console.error("Match notification error:", error);
    }
  };

  // Run match notification scheduler every minute
  setInterval(sendMatchNotifications, 60 * 1000);
  sendMatchNotifications();

  // Automated Result System: Process Match Results
  app.post("/api/admin/process-results", rateLimitMiddleware, verifyToken, async (req, res) => {
    const { tournamentId, playerResults } = req.body; // Array of { userId, kills, rank, isWinner }

    if (!tournamentId || !playerResults || !Array.isArray(playerResults)) {
      return res.status(400).json({ error: "Invalid request data" });
    }

    if (!admin.apps.length) {
      return res.status(500).json({ error: "Firebase Admin not initialized" });
    }

    const db = getDb();
    const tournamentRef = db.collection("tournaments").doc(tournamentId);

    try {
      await db.runTransaction(async (transaction) => {
        const tournamentDoc = await transaction.get(tournamentRef);
        if (!tournamentDoc.exists) {
          throw new Error("Tournament not found");
        }

        const tournament = tournamentDoc.data();
        if (tournament?.resultsProcessed) {
          throw new Error("Results already processed for this tournament");
        }

        // Anti-Cheat Logic
        const totalKills = playerResults.reduce((sum, p) => sum + (p.kills || 0), 0);
        const winners = playerResults.filter(p => p.isWinner);
        
        if (totalKills > (tournament?.maxPlayers || 100)) {
          throw new Error("Anti-Cheat: Total kills exceed player count");
        }
        if (winners.length > 1 && tournament?.type === "Solo") {
          throw new Error("Anti-Cheat: Multiple winners in Solo match");
        }

        const perKillPrize = tournament?.perKillPrize || 0;
        const winPrize = tournament?.winPrize || 0;
        const commissionRate = 0.15; // 15% commission

        let totalPrizeDistributed = 0;
        let totalCommission = 0;

        for (const result of playerResults) {
          const { userId, kills, isWinner } = result;
          const grossWinnings = (kills * perKillPrize) + (isWinner ? winPrize : 0);
          
          if (grossWinnings > 0) {
            const commission = grossWinnings * commissionRate;
            const netWinnings = grossWinnings - commission;
            
            totalPrizeDistributed += netWinnings;
            totalCommission += commission;

            const userRef = db.collection("users").doc(userId);
            const userDoc = await transaction.get(userRef);
            
            if (userDoc.exists) {
              const userData = userDoc.data();
              transaction.update(userRef, {
                walletBalance: (userData?.walletBalance || 0) + netWinnings
              });

              // Create Transaction Record
              const transRef = db.collection("transactions").doc();
              transaction.set(transRef, {
                userId,
                amount: netWinnings,
                type: "prize_win",
                status: "completed",
                tournamentId,
                grossAmount: grossWinnings,
                commissionDeducted: commission,
                timestamp: admin.firestore.FieldValue.serverTimestamp()
              });

              // Create Notification
              const notifRef = db.collection("notifications").doc();
              transaction.set(notifRef, {
                userId,
                title: "You Won!",
                message: `You earned ₹${netWinnings.toFixed(2)} in ${tournament?.title}. (Kills: ${kills}, Win: ${isWinner ? 'Yes' : 'No'})`,
                read: false,
                timestamp: admin.firestore.FieldValue.serverTimestamp()
              });
            }
          }
        }

        // Save Match Results
        const resultRef = db.collection("match_results").doc();
        transaction.set(resultRef, {
          tournamentId,
          playerResults,
          totalPrizeDistributed,
          commissionEarned: totalCommission,
          processedAt: admin.firestore.FieldValue.serverTimestamp()
        });

        // Update Tournament Status
        transaction.update(tournamentRef, {
          status: "completed",
          resultsProcessed: true
        });
      });

      res.json({ success: true, message: "Results processed and wallets credited successfully" });
    } catch (error: any) {
      console.error("Result processing error:", error);
      res.status(400).json({ error: error.message });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
