"""
Paystack Integration Utilities
Handles all Paystack payment operations
"""
import requests
import json
from django.conf import settings
from django.utils import timezone
from datetime import timedelta
import hashlib
import hmac

PAYSTACK_API_URL = settings.PAYSTACK_API_URL
PAYSTACK_SECRET_KEY = settings.PAYSTACK_SECRET_KEY
PAYSTACK_PUBLIC_KEY = settings.PAYSTACK_PUBLIC_KEY
PREMIUM_PRICE_NGN = settings.PREMIUM_PRICE_NGN


def initialize_payment(user, amount=None, email=None):
    """
    Initialize a Paystack payment transaction
    Returns: {
        'status': 'success'|'error',
        'data': {
            'authorization_url': 'https://checkout.paystack.com/...',
            'access_code': 'xxx',
            'reference': 'xxx'
        },
        'message': ''
    }
    """
    
    if amount is None:
        amount = PREMIUM_PRICE_NGN
    
    if email is None:
        email = user.email
    
    print(f"DEBUG: Initializing Paystack payment for {user.username} - {amount} NGN")
    
    headers = {
        'Authorization': f'Bearer {PAYSTACK_SECRET_KEY}',
        'Content-Type': 'application/json'
    }
    
    # Generate unique reference
    reference = f"premium_{user.id}_{int(timezone.now().timestamp())}"
    
    payload = {
        'email': email,
        'amount': amount * 100,  # Paystack expects amount in kobo (cents)
        'reference': reference,
        'metadata': {
            'user_id': user.id,
            'username': user.username,
            'product': 'premium_subscription',
            'duration_days': 30
        }
    }
    
    try:
        response = requests.post(
            f'{PAYSTACK_API_URL}/transaction/initialize',
            json=payload,
            headers=headers,
            timeout=10
        )
        
        print(f"DEBUG: Paystack response status: {response.status_code}")
        result = response.json()
        print(f"DEBUG: Paystack response: {result}")
        
        if response.status_code == 200 and result.get('status'):
            return {
                'status': 'success',
                'data': result.get('data', {}),
                'message': 'Payment initialized successfully'
            }
        else:
            error_msg = result.get('message', 'Payment initialization failed')
            print(f"ERROR: {error_msg}")
            return {
                'status': 'error',
                'data': {},
                'message': error_msg
            }
            
    except Exception as e:
        print(f"ERROR in initialize_payment: {e}")
        import traceback
        traceback.print_exc()
        return {
            'status': 'error',
            'data': {},
            'message': f'Payment initialization failed: {str(e)}'
        }


def verify_payment(reference):
    """
    Verify a Paystack payment using the reference code
    Returns: {
        'status': 'success'|'error',
        'payment_status': 'success'|'pending'|'failed',
        'data': {...}
    }
    """
    
    print(f"DEBUG: Verifying Paystack payment with reference: {reference}")
    
    headers = {
        'Authorization': f'Bearer {PAYSTACK_SECRET_KEY}',
    }
    
    try:
        response = requests.get(
            f'{PAYSTACK_API_URL}/transaction/verify/{reference}',
            headers=headers,
            timeout=10
        )
        
        print(f"DEBUG: Verify response status: {response.status_code}")
        result = response.json()
        print(f"DEBUG: Verify response: {result}")
        
        if response.status_code == 200 and result.get('status'):
            payment_data = result.get('data', {})
            payment_status = payment_data.get('status', 'pending')
            
            return {
                'status': 'success',
                'payment_status': payment_status,
                'data': payment_data,
                'message': f'Payment status: {payment_status}'
            }
        else:
            error_msg = result.get('message', 'Payment verification failed')
            print(f"ERROR: {error_msg}")
            return {
                'status': 'error',
                'payment_status': 'pending',
                'data': {},
                'message': error_msg
            }
            
    except Exception as e:
        print(f"ERROR in verify_payment: {e}")
        import traceback
        traceback.print_exc()
        return {
            'status': 'error',
            'payment_status': 'pending',
            'data': {},
            'message': f'Payment verification failed: {str(e)}'
        }


def verify_webhook_signature(payload, signature):
    """
    Verify Paystack webhook signature
    Paystack sends: X-Paystack-Signature header
    """
    
    if not signature:
        print("ERROR: No signature provided")
        return False
    
    try:
        # Compute hash
        hash_object = hmac.new(
            PAYSTACK_SECRET_KEY.encode('utf-8'),
            payload,
            hashlib.sha512
        )
        computed_signature = hash_object.hexdigest()
        
        # Compare
        if computed_signature == signature:
            print("DEBUG: Webhook signature verified successfully")
            return True
        else:
            print(f"ERROR: Webhook signature mismatch")
            print(f"  Expected: {computed_signature}")
            print(f"  Got: {signature}")
            return False
            
    except Exception as e:
        print(f"ERROR in verify_webhook_signature: {e}")
        return False


def get_payment_plans():
    """
    Get available payment plans from Paystack
    """
    
    headers = {
        'Authorization': f'Bearer {PAYSTACK_SECRET_KEY}',
    }
    
    try:
        response = requests.get(
            f'{PAYSTACK_API_URL}/plan',
            headers=headers,
            timeout=10
        )
        
        if response.status_code == 200:
            return response.json().get('data', [])
        else:
            return []
            
    except Exception as e:
        print(f"ERROR in get_payment_plans: {e}")
        return []


def get_payment_status_badge(status):
    """Get badge/emoji for payment status"""
    
    badges = {
        'success': '✅ Success',
        'pending': '⏳ Pending',
        'failed': '❌ Failed',
        'cancelled': '⛔ Cancelled',
    }
    return badges.get(status, '❓ Unknown')
