# 🚀 Quick Start - AI Fact-Check Bot

## 🎯 What You Have Now

Your app now has a **Grok-like AI fact-checking bot** that:

```
User Query: "Is the moon landing fake?"
          ↓
   AI Analysis (BERT)
          ↓
   Response: {
     "is_fake": true,
     "confidence": 0.95,
     "explanation": "The moon landing is well-documented...",
     "remaining_queries": 4
   }
```

---

## 🚀 How to Test (Using Thunder Client or Postman)

### **1. Register** (if you haven't)
```
POST http://localhost:8000/api/register/

Body:
{
  "username": "botuser",
  "password": "botpass123",
  "email": "bot@test.com"
}
```

### **2. Login & Get Token**
```
POST http://localhost:8000/api/token/

Body:
{
  "username": "botuser",
  "password": "botpass123"
}

Response: {"access": "YOUR_TOKEN_HERE", ...}
```

### **3. Add Bearer Token to Headers**
```
Authorization: Bearer YOUR_TOKEN_HERE
```

### **4. Test the Bot**

#### Test 1: Fake News Detection
```
POST http://localhost:8000/api/moderation/verify-claim/

Body:
{
  "claim": "The moon landing was fake and never happened"
}
```
Expected: 
- ✅ `is_fake: true`
- ✅ `confidence: 0.95+`
- ✅ Detailed explanation

#### Test 2: Legitimate Information
```
POST http://localhost:8000/api/moderation/verify-claim/

Body:
{
  "claim": "The Earth orbits around the Sun"
}
```
Expected:
- ✅ `is_fake: false`
- ✅ `category: legitimate`

#### Test 3: Query Limit
Make **5 more queries** (6 total) and the last one should fail:
```
Status: 429 Too Many Requests
Error: "Query limit reached. Upgrade to premium..."
```

### **5. Check Subscription**
```
GET http://localhost:8000/api/moderation/subscription/

Response:
{
  "username": "botuser",
  "tier": "free",
  "prompts_used_this_month": 6,
  "is_premium": false
}
```

### **6. Upgrade to Premium**
```
POST http://localhost:8000/api/moderation/subscription/upgrade/

Response:
{
  "message": "Successfully upgraded to premium",
  "subscription": {
    "tier": "premium",
    "is_premium": true,
    "premium_until": "2026-06-28..."
  }
}
```

### **7. View History**
```
GET http://localhost:8000/api/moderation/verifications/

Response: [list of all your claims and AI responses]
```

---

## 📊 Admin Dashboard

Go to: `http://localhost:8000/admin/`

### View All Subscriptions:
- Admin → Subscriptions → See all users' tier status

### View All Queries:
- Admin → Claim Verifications → See all claims & AI responses

---

## 🎮 Test Scenarios

### Free Tier User Flow:
```
1. User registers → Auto-created with tier='free'
2. Makes claim → Response shows "remaining_queries: 4"
3. Makes 4 more → "remaining_queries: 0"
4. Tries 6th → Error: 429 Too Many Requests
5. Upgrades → premium_until set to 30 days from now
6. Makes unlimited queries
```

### Categories the Bot Recognizes:

| Claim Type | Example | Response |
|-----------|---------|----------|
| Misinformation | "Moon landing fake" | is_fake: true, confidence: 0.95 |
| Conspiracy | "JFK conspiracy" | category: conspiracy |
| Unverified | "New discovery" | category: unverified |
| Legitimate | "Earth orbits Sun" | is_fake: false |
| Partially True | "COVID from 5G" | category: partially_true |

---

## 💡 Behind the Scenes

### AI Model:
- **BERT** (facebook/bart-large-mnli) for zero-shot classification
- Runs locally on your server (no external API needed)
- Fast responses (< 1 second)

### Fallback:
- If BERT fails, uses keyword-based detection
- Still provides useful explanations

### Database:
- `UserSubscription` table: Tracks tier & monthly quota
- `ClaimVerification` table: Stores all queries & responses
- Auto-resets quota every 30 days

---

## ✅ Verification Checklist

- [ ] Register & login works
- [ ] Get Bearer token
- [ ] Add token to headers
- [ ] Test moon landing claim → Returns misinformation
- [ ] Test legitimate claim → Returns legitimate
- [ ] Make 5+ queries → Gets query limit error on 6th
- [ ] Check subscription status
- [ ] Upgrade to premium
- [ ] Make more queries after upgrade
- [ ] View verification history
- [ ] Check admin dashboard

---

## 🎉 You're Done!

All endpoints are live and ready to use!

**Next steps (optional):**
1. Add Stripe payment for premium upgrades
2. Integrate with real-time notifications
3. Add email alerts for subscription expiry
4. Build mobile app using same API
