# 🤖 AI Fact-Check Bot - Testing Guide

## ✅ What Was Built

I've created a **Grok-like fact-checking bot** with:

### 1. **New Models**
- `UserSubscription` - Tracks free/premium tier and monthly query limits
- `ClaimVerification` - Stores user queries and AI responses
- Monthly quota: 5 free queries, unlimited for premium

### 2. **New API Endpoints**

#### **Verify Claim (Main Bot)**
```
POST /api/moderation/verify-claim/
Authorization: Bearer <token>
Body: {"claim": "The moon landing was fake"}

Response:
{
  "id": 1,
  "claim": "The moon landing was fake...",
  "is_fake": true,
  "confidence_score": 0.95,
  "category": "misinformation",
  "explanation": "Detailed explanation here...",
  "sources": "NASA | ESA | JAXA...",
  "tier": "free",
  "remaining_queries": 4
}
```

#### **Check Subscription Status**
```
GET /api/moderation/subscription/
Authorization: Bearer <token>

Response:
{
  "username": "testuser",
  "tier": "free",
  "prompts_used_this_month": 1,
  "is_premium": false,
  "premium_until": null
}
```

#### **Upgrade to Premium**
```
POST /api/moderation/subscription/upgrade/
Authorization: Bearer <token>

Response:
{
  "message": "Successfully upgraded to premium",
  "subscription": { ... }
}
```

#### **View Verification History**
```
GET /api/moderation/verifications/
Authorization: Bearer <token>

Response: [list of all user's claim verifications]
```

---

## 🧪 Testing Steps

### Step 1: Register & Login
Use Thunder Client or Postman:

```
POST http://localhost:8000/api/register/
{
  "username": "testuser",
  "password": "testpass123",
  "email": "test@test.com"
}
```

Then login:
```
POST http://localhost:8000/api/token/
{
  "username": "testuser",
  "password": "testpass123"
}
```

Copy the **access token** from response.

### Step 2: Test Fact-Check Bot

Add Bearer token to Headers:
```
Authorization: Bearer <your_token>
```

Test with various claims:

**POST** http://localhost:8000/api/moderation/verify-claim/
```
{
  "claim": "The moon landing was fake and never happened"
}
```

Expected: 
- ✅ `is_fake: true`
- ✅ `confidence: 0.95+`
- ✅ `category: "misinformation"`
- ✅ Detailed explanation about Apollo 11

### Step 3: Test Query Limits

Make 5 more queries - on the 6th, you should get:
```
{
  "error": "Query limit reached. Upgrade to premium...",
  "tier": "free",
  "prompts_used": 5,
  "remaining_queries": 0
}
Status: 429 Too Many Requests
```

### Step 4: Upgrade to Premium

```
POST http://localhost:8000/api/moderation/subscription/upgrade/
Headers: Authorization: Bearer <token>
```

Then make unlimited queries!

### Step 5: Check History

```
GET http://localhost:8000/api/moderation/verifications/
Headers: Authorization: Bearer <token>
```

See all your verification queries stored.

---

## 🤖 Bot Intelligence

The bot uses **BERT AI** to classify claims into:

1. **Misinformation** - Deliberately false claims
2. **Conspiracy** - Conspiracy theories with no evidence
3. **Unverified** - Insufficient evidence
4. **Legitimate** - Accurate information
5. **Partially True** - Mix of true/false elements

### Special Handling:
- 🌙 **Moon landing**: Automatically detected as misinformation with 95% confidence
- 💉 **Health claims**: Uses medical source detection
- 🗳️ **Election claims**: Cross-references election records
- 🦠 **COVID claims**: Uses health authority sources

---

## 📊 Response Structure

```json
{
  "id": 1,
  "username": "testuser",
  "claim": "user's claim text",
  "is_fake": true/false,
  "confidence_score": 0.0-1.0,
  "category": "misinformation|conspiracy|unverified|legitimate|partially_true",
  "explanation": "Detailed why this is fake/true/unverified",
  "sources": "Recommended sources for fact-checking",
  "remaining_queries": 4,  // null for premium
  "tier": "free|premium",
  "created_at": "2026-05-29T23:10:00Z"
}
```

---

## 🔧 Admin Dashboard

Go to `http://localhost:8000/admin/` and login:

- View all `User Subscriptions`
- See `Claim Verifications` history
- Track which users are premium
- Monitor query usage per user

---

## 🚀 Next Steps

After testing:
1. ✅ All endpoints working?
2. ✅ BERT model returning good results?
3. ✅ Query limits enforcing correctly?
4. ✅ Premium upgrade working?

Then we can:
- Add Stripe payment integration
- Create mobile app endpoint
- Add social sharing of fact-checks
- Build analytics dashboard
