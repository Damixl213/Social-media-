# 🚀 FRONTEND + BACKEND PAYMENT INTEGRATION GUIDE

## 📋 Table of Contents
1. Backend Production Setup
2. Frontend Integration
3. Payment Flow Architecture
4. Testing Checklist
5. Deployment Steps

---

## **PART 1: BACKEND PRODUCTION SETUP** 

### Step 1A: Get Live Paystack Keys

1. Login to **Paystack Dashboard** (https://paystack.com)
2. Go: **Settings → API Keys & Webhooks**
3. Toggle to **LIVE MODE** (not test)
4. Copy:
   - **Public Key** (starts with `pk_live_`)
   - **Secret Key** (starts with `sk_live_`)

### Step 1B: Update Backend `.env`

```bash
# Production
PAYSTACK_PUBLIC_KEY=pk_live_xxxxxxxxxxxxx
PAYSTACK_SECRET_KEY=sk_live_xxxxxxxxxxxxx

# Django
DEBUG=False
ALLOWED_HOSTS=yourdomain.com,www.yourdomain.com

# Database
# For production, use PostgreSQL instead of SQLite
```

### Step 1C: Configure Webhook URL

In **Paystack Dashboard**:
1. Settings → API Keys & Webhooks
2. **Webhook URL**: `https://yourdomain.com/api/moderation/payment/webhook/`
3. **Events**: Select:
   - `charge.success` ✅
   - `charge.failed` ✅
4. Save

### Step 1D: Production Deployment

```bash
# 1. Use PostgreSQL (not SQLite)
# 2. Set DEBUG = False in settings.py
# 3. Configure SSL certificate
# 4. Run migrations
python manage.py migrate

# 5. Create superuser
python manage.py createsuperuser

# 6. Collect static files
python manage.py collectstatic --noinput

# 7. Start with Gunicorn (not runserver)
gunicorn core.wsgi:application
```

---

## **PART 2: FRONTEND INTEGRATION**

### What Frontend Needs to Do

#### **Option A: Simple Payment Flow** (Recommended)

```javascript
// 1. Get token on login
async function login(username, password) {
  const res = await fetch('https://api.yourdomain.com/api/token/', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password })
  });
  const { access } = await res.json();
  localStorage.setItem('token', access);
  return access;
}

// 2. Show upgrade button
function showUpgradeButton() {
  const btn = document.getElementById('upgrade-btn');
  btn.addEventListener('click', initializePayment);
}

// 3. Initialize payment
async function initializePayment() {
  const token = localStorage.getItem('token');
  
  const res = await fetch('https://api.yourdomain.com/api/moderation/payment/initialize/', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      amount: 2500  // NGN
    })
  });
  
  const { authorization_url, reference } = await res.json();
  
  // Store reference in localStorage for later verification
  localStorage.setItem('paymentReference', reference);
  
  // Redirect to Paystack checkout
  window.location.href = authorization_url;
}

// 4. Handle redirect after payment
async function handlePaymentCallback() {
  // After user completes payment, Paystack redirects back
  // Get reference from URL or localStorage
  const reference = localStorage.getItem('paymentReference');
  
  if (!reference) return;
  
  const token = localStorage.getItem('token');
  
  // Verify payment
  const res = await fetch('https://api.yourdomain.com/api/moderation/payment/verify/', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ reference })
  });
  
  const data = await res.json();
  
  if (data.status === 'success') {
    alert('🎉 Premium activated!');
    // Update UI to show premium status
    updatePremiumUI(data.subscription);
  } else {
    alert('Payment pending. Please try again.');
  }
}

// Run on page load
window.addEventListener('load', handlePaymentCallback);
```

---

#### **Option B: React Integration** (Modern)

```jsx
import { useState, useEffect } from 'react';

export function UpgradeButton({ token }) {
  const [loading, setLoading] = useState(false);
  
  async function handleUpgrade() {
    setLoading(true);
    
    try {
      const res = await fetch('https://api.yourdomain.com/api/moderation/payment/initialize/', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ amount: 2500 })
      });
      
      const { authorization_url } = await res.json();
      
      // Redirect to Paystack
      window.location.href = authorization_url;
    } catch (error) {
      alert('Payment initialization failed');
    } finally {
      setLoading(false);
    }
  }
  
  return (
    <button 
      onClick={handleUpgrade}
      disabled={loading}
      className="btn-primary"
    >
      {loading ? 'Processing...' : '💎 Upgrade to Premium - ₦2,500'}
    </button>
  );
}

export function PremiumStatus({ token }) {
  const [subscription, setSubscription] = useState(null);
  
  useEffect(() => {
    async function getStatus() {
      const res = await fetch('https://api.yourdomain.com/api/moderation/subscription/', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await res.json();
      setSubscription(data);
    }
    
    getStatus();
  }, [token]);
  
  if (!subscription) return <p>Loading...</p>;
  
  return (
    <div className="subscription-card">
      {subscription.is_premium ? (
        <>
          <h3>✅ Premium Active</h3>
          <p>Unlimited fact-checks</p>
          <p>Until: {new Date(subscription.premium_until).toLocaleDateString()}</p>
        </>
      ) : (
        <>
          <h3>Free Tier</h3>
          <p>Queries used: {subscription.prompts_used_this_month}/5</p>
          <UpgradeButton token={token} />
        </>
      )}
    </div>
  );
}
```

---

#### **Option C: Vue Integration**

```vue
<template>
  <div>
    <!-- Premium Status Display -->
    <div v-if="subscription" class="subscription-card">
      <h3 v-if="subscription.is_premium">
        ✅ Premium Active
      </h3>
      <h3 v-else>
        Free Tier - {{ subscription.prompts_used_this_month }}/5 queries used
      </h3>
      
      <!-- Upgrade Button -->
      <button 
        v-if="!subscription.is_premium"
        @click="upgradeToPremi
um"
        :disabled="loading"
      >
        {{ loading ? 'Processing...' : '💎 Upgrade - ₦2,500' }}
      </button>
    </div>
  </div>
</template>

<script>
export default {
  data() {
    return {
      subscription: null,
      loading: false,
      token: localStorage.getItem('token')
    };
  },
  
  mounted() {
    this.fetchSubscription();
    this.handlePaymentCallback();
  },
  
  methods: {
    async fetchSubscription() {
      const res = await fetch('https://api.yourdomain.com/api/moderation/subscription/', {
        headers: { 'Authorization': `Bearer ${this.token}` }
      });
      this.subscription = await res.json();
    },
    
    async upgradeToPremi
um() {
      this.loading = true;
      
      try {
        const res = await fetch('https://api.yourdomain.com/api/moderation/payment/initialize/', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${this.token}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({ amount: 2500 })
        });
        
        const { authorization_url, reference } = await res.json();
        
        sessionStorage.setItem('paymentReference', reference);
        window.location.href = authorization_url;
      } catch (error) {
        alert('Payment failed');
      } finally {
        this.loading = false;
      }
    },
    
    async handlePaymentCallback() {
      const reference = sessionStorage.getItem('paymentReference');
      if (!reference) return;
      
      const res = await fetch('https://api.yourdomain.com/api/moderation/payment/verify/', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ reference })
      });
      
      const data = await res.json();
      if (data.status === 'success') {
        this.fetchSubscription();
        sessionStorage.removeItem('paymentReference');
      }
    }
  }
};
</script>
```

---

## **PART 3: COMPLETE PAYMENT FLOW ARCHITECTURE**

```
┌─────────────────────────────────────────────────────────────────┐
│                    USER INTERACTION                              │
└─────────────────────────────────────────────────────────────────┘
         ↓
┌─────────────────────────────────────────────────────────────────┐
│ FRONTEND (React/Vue/HTML)                                        │
│ 1. Show Premium button                                           │
│ 2. Click → Call initialize endpoint                              │
│ 3. Get authorization_url                                         │
│ 4. Redirect to Paystack checkout                                │
└─────────────────────────────────────────────────────────────────┘
         ↓
┌─────────────────────────────────────────────────────────────────┐
│ BACKEND (Django/Paystack)                                        │
│ 1. POST /api/moderation/payment/initialize/                     │
│ 2. Create PaystackPayment record (status: pending)              │
│ 3. Call Paystack API                                             │
│ 4. Return authorization_url to frontend                          │
└─────────────────────────────────────────────────────────────────┘
         ↓
┌─────────────────────────────────────────────────────────────────┐
│ PAYSTACK (Secure Payment Gateway)                               │
│ 1. Display checkout page                                         │
│ 2. User enters card details                                      │
│ 3. Process payment                                               │
│ 4. Redirect back to app with reference code                     │
└─────────────────────────────────────────────────────────────────┘
         ↓
┌─────────────────────────────────────────────────────────────────┐
│ FRONTEND (After Redirect)                                        │
│ 1. Detect redirect from Paystack                                │
│ 2. Call verify endpoint with reference                          │
│ 3. Backend checks payment status                                 │
│ 4. Update UI (Premium activated!)                               │
└─────────────────────────────────────────────────────────────────┘
         ↓
┌─────────────────────────────────────────────────────────────────┐
│ BACKEND (Verification)                                           │
│ POST /api/moderation/payment/verify/                            │
│ 1. Get reference code                                            │
│ 2. Call Paystack: "Is this payment real?"                       │
│ 3. Update UserSubscription (tier: premium)                      │
│ 4. Return success response                                       │
└─────────────────────────────────────────────────────────────────┘
```

---

## **PART 4: TESTING CHECKLIST**

### Development (Test Keys)
- [ ] Backend initialized with test keys
- [ ] Initialize endpoint returns authorization URL
- [ ] Frontend redirects to Paystack checkout
- [ ] Test card payment works
- [ ] Payment recorded in database
- [ ] Verify endpoint checks payment status
- [ ] Subscription updated to premium
- [ ] Query count reset to 0

### Staging (Live Keys - No Real Money)
- [ ] Webhook URL configured in Paystack
- [ ] Webhook receives charge.success events
- [ ] Subscription auto-upgraded via webhook
- [ ] Email notifications sent
- [ ] Payment history visible in admin

### Production (Live Keys - Real Money)
- [ ] SSL certificate installed
- [ ] DEBUG = False
- [ ] PostgreSQL database configured
- [ ] Backups enabled
- [ ] Monitoring/logging set up
- [ ] Support team trained

---

## **PART 5: DEPLOYMENT STEPS**

### 5A: Pre-Deployment

```bash
# 1. Get live Paystack keys
# 2. Buy domain (yourdomain.com)
# 3. Set up hosting (Heroku, AWS, DigitalOcean, etc.)
# 4. Buy SSL certificate (free from Let's Encrypt)

# 5. Update .env
PAYSTACK_PUBLIC_KEY=pk_live_xxxxx
PAYSTACK_SECRET_KEY=sk_live_xxxxx
DEBUG=False
ALLOWED_HOSTS=yourdomain.com,www.yourdomain.com
DATABASE_URL=postgresql://...
```

### 5B: Database Migration (Production)

```bash
# 1. Switch from SQLite to PostgreSQL
# 2. Install: pip install psycopg2-binary

# 3. Update settings.py
DATABASES = {
    'default': {
        'ENGINE': 'django.db.backends.postgresql',
        'NAME': 'social_media_db',
        'USER': 'postgres',
        'PASSWORD': 'your_password',
        'HOST': 'localhost',
        'PORT': '5432',
    }
}

# 4. Run migrations
python manage.py migrate
```

### 5C: Deploy

```bash
# Using Heroku (example)
heroku create your-app-name
heroku config:set PAYSTACK_PUBLIC_KEY=pk_live_xxxxx
heroku config:set PAYSTACK_SECRET_KEY=sk_live_xxxxx
git push heroku main

# Your app is now live! 🚀
```

---

## **PART 6: COST BREAKDOWN**

### Monthly Costs

| Item | Cost | Notes |
|------|------|-------|
| Domain | $10 | yourdomain.com |
| Hosting | $15 | Basic DigitalOcean droplet |
| Database | Free/Paid | PostgreSQL |
| SSL Certificate | Free | Let's Encrypt |
| Paystack Fees | 1.5% | Per transaction |
| **Total** | **~$25+** | Per transaction fee added |

### Example: 100 Premium Users @ ₦2,500
- Paystack takes: ₦2,500 × 1.5% = **₦37.50**
- You receive: ₦2,500 - ₦37.50 = **₦2,462.50**

---

## **PART 7: FRONTEND CHECKLIST**

### Must Have
- [ ] Login/Register page
- [ ] Dashboard with subscription status
- [ ] Upgrade button (if free tier)
- [ ] Payment loading spinner
- [ ] Error handling
- [ ] Success message

### Nice to Have
- [ ] Payment history
- [ ] Cancel subscription
- [ ] Auto-renew toggle
- [ ] Invoice download
- [ ] Referral program

---

## **PART 8: SECURITY CHECKLIST**

### Backend
- [ ] API keys in `.env` (not in code)
- [ ] HTTPS only (no HTTP)
- [ ] CSRF protection enabled
- [ ] Rate limiting on payment endpoints
- [ ] Webhook signature verification

### Frontend
- [ ] No hardcoded API keys
- [ ] Token stored securely (localStorage OK for now)
- [ ] XSS protection
- [ ] CSRF tokens
- [ ] Input validation

---

## **🎯 QUICK START FOR FRONTEND DEV**

When building frontend:

1. **Login/Auth**
   ```
   POST /api/token/
   Input: username, password
   Output: access token
   ```

2. **Check Subscription**
   ```
   GET /api/moderation/subscription/
   Headers: Authorization: Bearer TOKEN
   Output: tier, is_premium, premium_until, prompts_used_this_month
   ```

3. **Start Payment**
   ```
   POST /api/moderation/payment/initialize/
   Headers: Authorization: Bearer TOKEN
   Input: { "amount": 2500 }
   Output: authorization_url (redirect here)
   ```

4. **Verify Payment**
   ```
   POST /api/moderation/payment/verify/
   Headers: Authorization: Bearer TOKEN
   Input: { "reference": "premium_10_xxx" }
   Output: status, subscription (updated)
   ```

5. **Use Premium Features**
   ```
   Unlimited fact-checks (no 5-query limit)
   ```

---

## **🚀 Summary**

Your payment system is **production-ready** when:

✅ Backend
- Live Paystack keys configured
- Webhook URL set up
- DEBUG = False
- PostgreSQL configured

✅ Frontend
- Implement initialize payment
- Implement verify payment
- Handle redirects
- Show loading states

✅ Security
- SSL certificate
- API keys in .env
- HTTPS only
- Input validation

✅ Deployment
- Domain purchased
- Hosting configured
- Migrations run
- Live! 🎉

**Questions? Let me know!** 🚀
