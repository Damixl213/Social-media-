# 📮 POSTMAN TESTING GUIDE - AI Fact-Check Bot

## Step 1: Download & Open Postman
- Download from: https://www.postman.com/downloads/
- Open Postman
- Create a new workspace (or use existing)

---

## Step 2️⃣: Register User

**Method:** `POST`
**URL:** `http://localhost:8000/api/users/register/`

**Headers:**
```
Content-Type: application/json
```

**Body (raw JSON):**
```json
{
  "username": "myuser",
  "password": "mypassword123",
  "email": "myuser@example.com"
}
```

**Click Send** ✓

**Expected Response (200):**
```json
{
  "message": "User registered successfully"
}
```

---

## Step 3️⃣: Get Authentication Token

**Method:** `POST`
**URL:** `http://localhost:8000/api/token/`

**Headers:**
```
Content-Type: application/json
```

**Body (raw JSON):**
```json
{
  "username": "myuser",
  "password": "mypassword123"
}
```

**Click Send** ✓

**Expected Response (200):**
```json
{
  "access": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ0b2tlbl90eXBlIjoiYWNjZXNzIiwiZXhwIjoxNzI...",
  "refresh": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```

**⚠️ IMPORTANT:** 
- Copy the entire `"access"` token value (without quotes)
- You'll need this for all next requests!

---

## Step 4️⃣: Add Token to Headers (IMPORTANT!)

For **ALL remaining requests**, add this header:

```
Authorization: Bearer YOUR_ACCESS_TOKEN_HERE
```

**Example:**
```
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ0b2tlbl90eXBlIjoiYWNjZXNzIiwiZXhwIjoxNzI...
```

### How to add in Postman:
1. Go to **Headers** tab
2. Click **Add new header**
3. Key: `Authorization`
4. Value: `Bearer YOUR_TOKEN_HERE`
5. Keep it checked ✓

---

## Step 5️⃣: TEST THE FACT-CHECK BOT! 🤖

**Method:** `POST`
**URL:** `http://localhost:8000/api/moderation/verify-claim/`

**Headers:**
```
Authorization: Bearer YOUR_TOKEN_HERE
Content-Type: application/json
```

**Body (raw JSON):**
```json
{
  "claim": "The moon landing was fake and never happened"
}
```

**Click Send** ✓

**Expected Response (201):**
```json
{
  "id": 1,
  "username": "myuser",
  "claim": "The moon landing was fake and never happened",
  "is_fake": true,
  "confidence_score": 0.95,
  "category": "misinformation",
  "explanation": "This claim has been identified as misinformation with 95.0% confidence. The statement contains elements that are factually incorrect or deliberately misleading...",
  "sources": "NASA | ESA | JAXA | Smithsonian Institution | University space research centers",
  "remaining_queries": 4,
  "tier": "free",
  "created_at": "2026-05-30T00:10:00Z"
}
```

---

## Step 6️⃣: Test More Claims

Try these claims (use same endpoint, just change the `claim` text):

### Claim 2: Legitimate Information
```json
{
  "claim": "The Earth orbits around the Sun"
}
```
Expected: `is_fake: false` or `category: legitimate`

### Claim 3: Conspiracy Theory
```json
{
  "claim": "The government is hiding aliens from us"
}
```
Expected: `category: conspiracy`

### Claim 4: Vaccine Misinformation
```json
{
  "claim": "Vaccines contain microchips for tracking"
}
```
Expected: `is_fake: true, confidence: 0.95`

### Claim 5: Unverified
```json
{
  "claim": "A new scientific discovery was made"
}
```
Expected: `category: unverified`

---

## Step 7️⃣: Check Your Subscription Status

**Method:** `GET`
**URL:** `http://localhost:8000/api/moderation/subscription/`

**Headers:**
```
Authorization: Bearer YOUR_TOKEN_HERE
```

**Body:** (leave empty)

**Click Send** ✓

**Expected Response (200):**
```json
{
  "username": "myuser",
  "tier": "free",
  "prompts_used_this_month": 5,
  "is_premium": false,
  "premium_until": null,
  "created_at": "2026-05-30T00:10:00Z"
}
```

---

## Step 8️⃣: Test Query Limits (Make 6th Query)

Try to make another claim (you should have 5/5 used):

**Method:** `POST`
**URL:** `http://localhost:8000/api/moderation/verify-claim/`

**Headers:**
```
Authorization: Bearer YOUR_TOKEN_HERE
Content-Type: application/json
```

**Body:**
```json
{
  "claim": "Test another claim"
}
```

**Click Send** ✓

**Expected Response (429 - Too Many Requests):**
```json
{
  "error": "Query limit reached. Upgrade to premium for unlimited access.",
  "tier": "free",
  "prompts_used": 5,
  "remaining_queries": 0
}
```

✅ **This shows the query limit is working!**

---

## Step 9️⃣: Upgrade to Premium (Optional)

**Method:** `POST`
**URL:** `http://localhost:8000/api/moderation/subscription/upgrade/`

**Headers:**
```
Authorization: Bearer YOUR_TOKEN_HERE
Content-Type: application/json
```

**Body:** (leave empty or use `{}`)

**Click Send** ✓

**Expected Response (200):**
```json
{
  "message": "Successfully upgraded to premium",
  "subscription": {
    "username": "myuser",
    "tier": "premium",
    "prompts_used_this_month": 0,
    "is_premium": true,
    "premium_until": "2026-06-29T00:10:00Z",
    "created_at": "2026-05-30T00:10:00Z"
  }
}
```

**Now you can make unlimited claims!** 🎉

---

## Step 🔟: View Your Verification History

**Method:** `GET`
**URL:** `http://localhost:8000/api/moderation/verifications/`

**Headers:**
```
Authorization: Bearer YOUR_TOKEN_HERE
```

**Body:** (leave empty)

**Click Send** ✓

**Expected Response (200):**
```json
[
  {
    "id": 5,
    "username": "myuser",
    "claim": "Vaccines contain microchips for tracking",
    "is_fake": true,
    "confidence_score": 0.95,
    "category": "misinformation",
    "explanation": "...",
    "sources": "...",
    "remaining_queries": null,
    "tier": "premium",
    "created_at": "2026-05-30T00:10:00Z"
  },
  {
    "id": 4,
    "claim": "The government is hiding aliens from us",
    ...
  },
  ...
]
```

✅ **All your fact-checks in one place!**

---

## 📋 Summary Checklist

- [ ] **Step 1**: Registered user
- [ ] **Step 2**: Got access token
- [ ] **Step 3**: Added Bearer token to headers
- [ ] **Step 4**: Tested moon landing claim → Misinformation detected ✓
- [ ] **Step 5**: Tested legitimate claim → Works ✓
- [ ] **Step 6**: Tested conspiracy claim → Works ✓
- [ ] **Step 7**: Checked subscription (5/5 used)
- [ ] **Step 8**: Tested 6th query → 429 error ✓
- [ ] **Step 9**: Upgraded to premium
- [ ] **Step 10**: Made unlimited queries ✓
- [ ] **Step 11**: Viewed verification history ✓

---

## 🐛 Troubleshooting

### Issue: 404 Not Found
**Solution:** Make sure server is running
```bash
python manage.py runserver
```

### Issue: 401 Unauthorized
**Solution:** Check Bearer token in headers
- Go to Step 2 again
- Copy the new token
- Update Authorization header

### Issue: 400 Bad Request
**Solution:** Check JSON format
- Use raw JSON (not form-data)
- Make sure `claim` field is not empty
- Check for syntax errors in JSON

### Issue: 429 Too Many Requests
**Solution:** You've used all 5 free queries
- Wait 30 days for reset, OR
- Upgrade to premium (Step 9)

---

## 💡 Pro Tips

1. **Save requests**: Click "Save" to save requests for reuse
2. **Use variables**: Create a variable `{{token}}` and reuse it
3. **Test multiple users**: Register different users to test independently
4. **Check timestamps**: Each query has `created_at` showing when it was checked
5. **Export results**: Right-click responses → Download to save test results

---

## 🎉 You're All Set!

Your AI Fact-Check Bot is fully functional and ready to use!

**Next steps:**
- Integrate into your frontend
- Show results to users
- Build mobile app using same API
- Add payment processing for premium upgrades

---

**Happy fact-checking!** ✨
