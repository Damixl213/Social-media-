#!/usr/bin/env python
import requests
import json

BASE = 'http://localhost:8000/api'

print('=' * 70)
print('TESTING FACT-CHECK BOT')
print('=' * 70)

# Step 1: Register
print('\n1. REGISTER USER')
print('-' * 70)
reg_data = {
    'username': 'botuser456',
    'password': 'botpass456',
    'email': 'bot456@test.com'
}
r = requests.post(f'{BASE}/users/register/', json=reg_data)
print(f'Status: {r.status_code}')
print(f'Response: {r.json()}')

# Step 2: Login
print('\n2. LOGIN & GET TOKEN')
print('-' * 70)
login_data = {
    'username': 'botuser456',
    'password': 'botpass456'
}
r = requests.post(f'{BASE}/token/', json=login_data)
if r.status_code == 200:
    token = r.json()['access']
    print(f'OK - Token: {token[:50]}...')
else:
    print(f'ERROR: {r.status_code}')
    print(r.text)
    exit()

headers = {'Authorization': f'Bearer {token}'}

# Step 3: Test fact-check bot
print('\n3. TEST FACT-CHECK BOT')
print('-' * 70)
claim_data = {'claim': 'The moon landing was fake and never happened'}
r = requests.post(f'{BASE}/moderation/verify-claim/', json=claim_data, headers=headers)
print(f'Status: {r.status_code}')
if r.status_code == 201:
    resp = r.json()
    print('OK - Response:')
    print(f'  is_fake: {resp.get("is_fake")}')
    print(f'  confidence: {resp.get("confidence_score")}')
    print(f'  category: {resp.get("category")}')
    print(f'  remaining_queries: {resp.get("remaining_queries")}')
    print(f'  explanation: {resp.get("explanation")[:100]}...')
else:
    print(f'ERROR: {r.status_code}')
    print(r.text[:500])

# Step 4: Check subscription
print('\n4. CHECK SUBSCRIPTION')
print('-' * 70)
r = requests.get(f'{BASE}/moderation/subscription/', headers=headers)
if r.status_code == 200:
    sub = r.json()
    print('OK - Subscription:')
    print(f'  tier: {sub.get("tier")}')
    print(f'  prompts_used: {sub.get("prompts_used_this_month")}')
    print(f'  is_premium: {sub.get("is_premium")}')
else:
    print(f'ERROR: {r.status_code}')

print('\n' + '=' * 70)
print('TESTING COMPLETE!')
print('=' * 70)
