# 🚀 NEXT.JS + PAYSTACK PAYMENT INTEGRATION GUIDE

## 📋 Table of Contents
1. Project Setup
2. Authentication Flow
3. Payment Components
4. API Integration
5. Full Example App
6. Deployment
7. Testing

---

## **PART 1: NEXT.JS PROJECT SETUP**

### Step 1A: Create Next.js Project

```bash
npx create-next-app@latest social-media-frontend --typescript
cd social-media-frontend

# Choose:
✓ TypeScript: Yes
✓ ESLint: Yes
✓ Tailwind CSS: Yes
✓ src/ directory: Yes
✓ App Router: Yes
✓ Turbopack: Yes
```

### Step 1B: Install Dependencies

```bash
npm install axios next-auth zustand next-router
npm install paystack  # If using Paystack SDK

# Dev dependencies
npm install -D @types/node @types/react
```

### Step 1C: Setup Environment Variables

Create `.env.local`:

```
NEXT_PUBLIC_API_URL=http://localhost:8000
NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY=pk_live_xxxxx

# API Backend URL
NEXT_PUBLIC_BACKEND_URL=https://api.yourdomain.com
```

### Step 1D: Project Structure

```
src/
├── app/
│   ├── layout.tsx          # Root layout
│   ├── page.tsx            # Home page
│   ├── login/
│   │   └── page.tsx        # Login page
│   ├── dashboard/
│   │   └── page.tsx        # Dashboard
│   ├── upgrade/
│   │   └── page.tsx        # Upgrade page
│   └── callback/
│       └── page.tsx        # Payment callback
│
├── components/
│   ├── UpgradeButton.tsx
│   ├── PremiumStatus.tsx
│   ├── SubscriptionCard.tsx
│   ├── PaymentModal.tsx
│   └── LoadingSpinner.tsx
│
├── lib/
│   ├── api.ts              # API calls
│   ├── auth.ts             # Auth logic
│   ├── store.ts            # Zustand store
│   └── types.ts            # TypeScript types
│
├── hooks/
│   ├── useAuth.ts
│   ├── useSubscription.ts
│   └── usePayment.ts
│
└── styles/
    └── globals.css
```

---

## **PART 2: AUTHENTICATION SETUP**

### Create Auth Store (Zustand)

```typescript
// src/lib/store.ts
import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface User {
  id: number;
  username: string;
  email: string;
}

interface AuthStore {
  user: User | null;
  token: string | null;
  login: (token: string, user: User) => void;
  logout: () => void;
  setUser: (user: User) => void;
}

export const useAuthStore = create<AuthStore>()(
  persist(
    (set) => ({
      user: null,
      token: null,
      login: (token, user) => set({ token, user }),
      logout: () => set({ token: null, user: null }),
      setUser: (user) => set({ user }),
    }),
    {
      name: 'auth-storage',
    }
  )
);
```

### Create Auth Hook

```typescript
// src/hooks/useAuth.ts
import { useState } from 'react';
import axios from 'axios';
import { useAuthStore } from '@/lib/store';

export function useAuth() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { login, logout } = useAuthStore();

  const loginUser = async (username: string, password: string) => {
    setLoading(true);
    setError(null);

    try {
      const response = await axios.post(
        `${process.env.NEXT_PUBLIC_API_URL}/api/token/`,
        { username, password }
      );

      const { access } = response.data;
      
      // Fetch user data
      const userResponse = await axios.get(
        `${process.env.NEXT_PUBLIC_API_URL}/api/users/test/`,
        {
          headers: { Authorization: `Bearer ${access}` },
        }
      );

      login(access, userResponse.data);
      return true;
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Login failed');
      return false;
    } finally {
      setLoading(false);
    }
  };

  const registerUser = async (
    username: string,
    email: string,
    password: string
  ) => {
    setLoading(true);
    setError(null);

    try {
      await axios.post(
        `${process.env.NEXT_PUBLIC_API_URL}/api/users/register/`,
        { username, email, password, password2: password }
      );

      // Auto-login after registration
      return await loginUser(username, password);
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Registration failed');
      return false;
    } finally {
      setLoading(false);
    }
  };

  const logoutUser = () => {
    logout();
  };

  return { loginUser, registerUser, logoutUser, loading, error };
}
```

---

## **PART 3: SUBSCRIPTION & PAYMENT HOOKS**

### Subscription Hook

```typescript
// src/hooks/useSubscription.ts
import { useState, useEffect } from 'react';
import axios from 'axios';
import { useAuthStore } from '@/lib/store';

interface Subscription {
  tier: string;
  is_premium: boolean;
  prompts_used_this_month: number;
  premium_until: string | null;
}

export function useSubscription() {
  const [subscription, setSubscription] = useState<Subscription | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { token } = useAuthStore();

  const fetchSubscription = async () => {
    if (!token) return;
    
    setLoading(true);
    try {
      const response = await axios.get(
        `${process.env.NEXT_PUBLIC_API_URL}/api/moderation/subscription/`,
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      );
      setSubscription(response.data);
    } catch (err) {
      setError('Failed to fetch subscription');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (token) {
      fetchSubscription();
    }
  }, [token]);

  const refetch = () => fetchSubscription();

  return { subscription, loading, error, refetch };
}
```

### Payment Hook

```typescript
// src/hooks/usePayment.ts
import { useState } from 'react';
import axios from 'axios';
import { useAuthStore } from '@/lib/store';
import { useRouter } from 'next/navigation';
import { useSubscription } from './useSubscription';

interface PaymentInitResponse {
  authorization_url: string;
  reference: string;
  access_code: string;
  amount: number;
}

export function usePayment() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { token } = useAuthStore();
  const router = useRouter();
  const { refetch: refetchSubscription } = useSubscription();

  const initializePayment = async (amount: number = 2500) => {
    if (!token) {
      setError('Not authenticated');
      return null;
    }

    setLoading(true);
    setError(null);

    try {
      const response = await axios.post(
        `${process.env.NEXT_PUBLIC_API_URL}/api/moderation/payment/initialize/`,
        { amount },
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      );

      const { authorization_url, reference }: PaymentInitResponse = response.data;

      // Store reference for verification after payment
      sessionStorage.setItem('paymentReference', reference);

      return authorization_url;
    } catch (err: any) {
      setError(err.response?.data?.message || 'Payment initialization failed');
      return null;
    } finally {
      setLoading(false);
    }
  };

  const verifyPayment = async (reference: string) => {
    if (!token) {
      setError('Not authenticated');
      return null;
    }

    setLoading(true);
    setError(null);

    try {
      const response = await axios.post(
        `${process.env.NEXT_PUBLIC_API_URL}/api/moderation/payment/verify/`,
        { reference },
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      );

      if (response.data.status === 'success') {
        // Payment successful, refetch subscription
        await refetchSubscription();
        sessionStorage.removeItem('paymentReference');
        return true;
      }

      setError(response.data.message);
      return false;
    } catch (err: any) {
      setError(err.response?.data?.message || 'Payment verification failed');
      return false;
    } finally {
      setLoading(false);
    }
  };

  return {
    initializePayment,
    verifyPayment,
    loading,
    error,
  };
}
```

---

## **PART 4: REACT COMPONENTS**

### Premium Status Component

```typescript
// src/components/PremiumStatus.tsx
'use client';

import React from 'react';
import { useSubscription } from '@/hooks/useSubscription';
import { UpgradeButton } from './UpgradeButton';
import { LoadingSpinner } from './LoadingSpinner';

export function PremiumStatus() {
  const { subscription, loading } = useSubscription();

  if (loading) return <LoadingSpinner />;
  if (!subscription) return <div>Failed to load subscription</div>;

  return (
    <div className="bg-white rounded-lg shadow p-6 max-w-md">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-bold">
            {subscription.is_premium ? '✅ Premium' : '📊 Free Tier'}
          </h3>
          <p className="text-gray-600">
            {subscription.is_premium
              ? `Until ${new Date(subscription.premium_until!).toLocaleDateString()}`
              : `${subscription.prompts_used_this_month}/5 queries used`}
          </p>
        </div>

        {!subscription.is_premium && <UpgradeButton />}
      </div>
    </div>
  );
}
```

### Upgrade Button Component

```typescript
// src/components/UpgradeButton.tsx
'use client';

import React, { useState } from 'react';
import { usePayment } from '@/hooks/usePayment';
import { useRouter } from 'next/navigation';

export function UpgradeButton() {
  const { initializePayment, loading, error } = usePayment();
  const router = useRouter();

  const handleUpgrade = async () => {
    const authUrl = await initializePayment(2500);

    if (authUrl) {
      // Redirect to Paystack checkout
      window.location.href = authUrl;
    }
  };

  return (
    <div>
      <button
        onClick={handleUpgrade}
        disabled={loading}
        className="bg-blue-600 hover:bg-blue-700 text-white font-bold py-2 px-6 rounded-lg transition disabled:opacity-50"
      >
        {loading ? '⏳ Processing...' : '💎 Upgrade - ₦2,500'}
      </button>

      {error && <p className="text-red-500 mt-2">{error}</p>}
    </div>
  );
}
```

### Payment Callback Page

```typescript
// src/app/callback/page.tsx
'use client';

import { useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { usePayment } from '@/hooks/usePayment';
import { LoadingSpinner } from '@/components/LoadingSpinner';
import Link from 'next/link';

export default function PaymentCallbackPage() {
  const searchParams = useSearchParams();
  const { verifyPayment, loading } = usePayment();
  const [status, setStatus] = useState<'loading' | 'success' | 'failed'>('loading');
  const [message, setMessage] = useState('Verifying payment...');

  useEffect(() => {
    const verifyPaymentAsync = async () => {
      // Get reference from URL or sessionStorage
      const reference =
        searchParams.get('reference') ||
        sessionStorage.getItem('paymentReference');

      if (!reference) {
        setStatus('failed');
        setMessage('No payment reference found');
        return;
      }

      const success = await verifyPayment(reference);

      if (success) {
        setStatus('success');
        setMessage('🎉 Payment successful! Premium activated!');
      } else {
        setStatus('failed');
        setMessage('Payment verification failed. Please try again.');
      }
    };

    verifyPaymentAsync();
  }, []);

  if (loading || status === 'loading') {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <LoadingSpinner />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="bg-white rounded-lg shadow p-8 max-w-md text-center">
        {status === 'success' ? (
          <>
            <div className="text-4xl mb-4">✅</div>
            <h1 className="text-2xl font-bold text-green-600 mb-2">Success!</h1>
            <p className="text-gray-600 mb-6">{message}</p>
            <Link
              href="/dashboard"
              className="bg-green-600 hover:bg-green-700 text-white font-bold py-2 px-6 rounded-lg"
            >
              Go to Dashboard
            </Link>
          </>
        ) : (
          <>
            <div className="text-4xl mb-4">❌</div>
            <h1 className="text-2xl font-bold text-red-600 mb-2">Failed</h1>
            <p className="text-gray-600 mb-6">{message}</p>
            <Link
              href="/upgrade"
              className="bg-red-600 hover:bg-red-700 text-white font-bold py-2 px-6 rounded-lg"
            >
              Try Again
            </Link>
          </>
        )}
      </div>
    </div>
  );
}
```

### Dashboard Page

```typescript
// src/app/dashboard/page.tsx
'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/lib/store';
import { PremiumStatus } from '@/components/PremiumStatus';

export default function DashboardPage() {
  const router = useRouter();
  const { token, user } = useAuthStore();

  useEffect(() => {
    if (!token) {
      router.push('/login');
    }
  }, [token]);

  if (!user) {
    return <div>Loading...</div>;
  }

  return (
    <div className="min-h-screen bg-gray-100 py-12">
      <div className="max-w-4xl mx-auto">
        <h1 className="text-3xl font-bold mb-8">Welcome, {user.username}! 👋</h1>

        {/* Premium Status Card */}
        <div className="grid md:grid-cols-2 gap-8">
          <div>
            <h2 className="text-xl font-bold mb-4">Your Subscription</h2>
            <PremiumStatus />
          </div>

          <div>
            <h2 className="text-xl font-bold mb-4">Fact-Check Queries</h2>
            <div className="bg-white rounded-lg shadow p-6">
              <p className="text-gray-600">
                Use the claim verification API to fact-check claims
              </p>
              <button className="mt-4 bg-blue-600 text-white py-2 px-4 rounded">
                Verify a Claim
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
```

### Login Page

```typescript
// src/app/login/page.tsx
'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/hooks/useAuth';
import Link from 'next/link';

export default function LoginPage() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const { loginUser, loading, error } = useAuth();
  const router = useRouter();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const success = await loginUser(username, password);
    if (success) {
      router.push('/dashboard');
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-100">
      <div className="bg-white rounded-lg shadow p-8 max-w-md w-full">
        <h1 className="text-2xl font-bold mb-6 text-center">Login</h1>

        {error && (
          <div className="bg-red-100 text-red-600 p-3 rounded mb-4">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div className="mb-4">
            <label className="block text-gray-700 font-bold mb-2">
              Username
            </label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full border rounded-lg px-3 py-2"
              required
            />
          </div>

          <div className="mb-6">
            <label className="block text-gray-700 font-bold mb-2">
              Password
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full border rounded-lg px-3 py-2"
              required
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-2 rounded-lg disabled:opacity-50"
          >
            {loading ? 'Logging in...' : 'Login'}
          </button>
        </form>

        <p className="mt-4 text-center text-gray-600">
          Don't have an account?{' '}
          <Link href="/register" className="text-blue-600 hover:underline">
            Register
          </Link>
        </p>
      </div>
    </div>
  );
}
```

---

## **PART 5: UPGRADE PAGE**

```typescript
// src/app/upgrade/page.tsx
'use client';

import { useEffect } from 'react';
import { useAuthStore } from '@/lib/store';
import { useRouter } from 'next/navigation';
import { UpgradeButton } from '@/components/UpgradeButton';
import { useSubscription } from '@/hooks/useSubscription';

export default function UpgradePage() {
  const router = useRouter();
  const { token } = useAuthStore();
  const { subscription } = useSubscription();

  useEffect(() => {
    if (!token) {
      router.push('/login');
    }

    // Redirect if already premium
    if (subscription?.is_premium) {
      router.push('/dashboard');
    }
  }, [token, subscription?.is_premium]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-600 to-blue-800 flex items-center justify-center py-12">
      <div className="bg-white rounded-lg shadow-xl p-8 max-w-md">
        <h1 className="text-3xl font-bold text-center mb-2">Upgrade Premium</h1>
        <p className="text-gray-600 text-center mb-8">
          Get unlimited fact-checking queries
        </p>

        <div className="bg-blue-50 rounded-lg p-6 mb-8">
          <h2 className="text-2xl font-bold mb-4">✨ Premium Features</h2>
          <ul className="space-y-2 text-gray-700">
            <li>✅ Unlimited fact-check queries</li>
            <li>✅ 30-day premium access</li>
            <li>✅ Priority support</li>
            <li>✅ Advanced analytics</li>
          </ul>
        </div>

        <div className="bg-green-50 rounded-lg p-4 mb-8 text-center">
          <p className="text-gray-600 text-sm">Just</p>
          <p className="text-4xl font-bold text-green-600">₦2,500</p>
          <p className="text-gray-600 text-sm">for 30 days</p>
        </div>

        <div className="flex justify-center">
          <UpgradeButton />
        </div>

        <p className="text-center text-gray-500 text-xs mt-4">
          Secure payment powered by Paystack
        </p>
      </div>
    </div>
  );
}
```

---

## **PART 6: ENV CONFIGURATION**

### Development (.env.local)

```
NEXT_PUBLIC_API_URL=http://localhost:8000
NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY=pk_test_xxxxx
NEXT_PUBLIC_BACKEND_URL=http://localhost:8000
```

### Production (.env.production)

```
NEXT_PUBLIC_API_URL=https://api.yourdomain.com
NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY=pk_live_xxxxx
NEXT_PUBLIC_BACKEND_URL=https://api.yourdomain.com
```

---

## **PART 7: DEPLOYMENT**

### Vercel (Recommended for Next.js)

```bash
# Install Vercel CLI
npm i -g vercel

# Deploy
vercel

# Add environment variables in Vercel dashboard
NEXT_PUBLIC_API_URL=https://api.yourdomain.com
NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY=pk_live_xxxxx
```

### Docker Deployment

```dockerfile
# Dockerfile
FROM node:18-alpine

WORKDIR /app

COPY package*.json ./
RUN npm install

COPY . .
RUN npm run build

EXPOSE 3000

CMD ["npm", "start"]
```

```bash
docker build -t social-media-frontend .
docker run -p 3000:3000 social-media-frontend
```

---

## **PART 8: TESTING FLOW**

### Test Checklist

```
[ ] User can register
[ ] User can login
[ ] Dashboard shows subscription status
[ ] Free users see "Upgrade" button
[ ] Click upgrade redirects to Paystack
[ ] Payment modal opens
[ ] Test card (4111 1111 1111 1111) works
[ ] Redirected back to app after payment
[ ] Subscription shows as "Premium"
[ ] Query limit removed (unlimited)
```

### Test with Development Server

```bash
# Terminal 1: Start Django backend
cd backend
python manage.py runserver

# Terminal 2: Start Next.js frontend
cd ../frontend
npm run dev

# Open http://localhost:3000
```

---

## **PART 9: TIPS & TRICKS**

### Error Handling

```typescript
// Always wrap API calls in try-catch
try {
  const response = await initializePayment();
} catch (error) {
  console.error('Payment failed:', error);
  // Show user-friendly error
}
```

### Loading States

```typescript
// Use loading flag
{loading && <LoadingSpinner />}
{error && <ErrorMessage error={error} />}
{data && <SuccessMessage data={data} />}
```

### CORS Issues

If you get CORS errors, add to Django backend:

```python
# settings.py
CORS_ALLOWED_ORIGINS = [
    "http://localhost:3000",
    "https://yourdomain.com",
]
```

---

## **🎯 SUMMARY**

**Next.js Setup:**
- ✅ Project initialized
- ✅ Auth system with Zustand
- ✅ Payment hooks
- ✅ React components
- ✅ Environment configuration
- ✅ Deployment ready

**Frontend Flow:**
1. User registers/logs in
2. Dashboard shows subscription status
3. Free users click "Upgrade"
4. Redirected to Paystack checkout
5. Enter test card details
6. Redirected back with reference
7. Payment verified
8. Subscription upgraded ✅

**Ready to build!** 🚀

Questions? Anything unclear?
