import os
import requests
import base64
import re
import json
from django.conf import settings
from pathlib import Path

# BERT Model for fake news detection
try:
    from transformers import pipeline
    print("DEBUG: Transformers library loaded")
    # Load pre-trained model for zero-shot classification
    # This model can classify any text into categories
    classifier = pipeline("zero-shot-classification", 
                         model="facebook/bart-large-mnli")
    BERT_AVAILABLE = True
    print("DEBUG: BERT model loaded successfully")
except Exception as e:
    print(f"WARNING: Could not load BERT model: {e}")
    BERT_AVAILABLE = False
    classifier = None


# Load service account credentials
def get_service_account_token():
    """Load and get token from service account JSON"""
    service_account_path = Path(settings.BASE_DIR) / 'service-account.json'
    
    if not service_account_path.exists():
        print("WARNING: service-account.json not found")
        return None
    
    try:
        with open(service_account_path, 'r') as f:
            service_account = json.load(f)
        
        # For now, we'll use the API key from the service account
        # In production, you'd use OAuth flow
        print(f"DEBUG: Service account loaded successfully")
        return service_account
    except Exception as e:
        print(f"ERROR loading service account: {e}")
        return None


def analyze_toxicity(text):
    """
    Analyze toxicity using keyword-based detection and regex patterns.
    Returns toxicity score (0-1)
    """
    score, _, _ = check_comment_toxicity(text)
    return score


def check_comment_toxicity(text):
    """
    Check if a comment contains offensive, abusive, hateful, or guideline-violating content.
    Returns (toxicity_score, is_offensive, matched_terms)
    """
    if not text:
        return 0.0, False, []

    toxic_keywords = {
        'severe': [
            'asshole', 'bastard', 'bitch', 'crap', 'fuck', 'fucking', 'fucked', 'shit','hell',
            'motherfucker', 'dickhead', 'retard', 'retarded', 'fag', 'faggot',
            'nigger', 'nigga', 'whore', 'slut', 'cunt', 'piss', 'pissed',
            'bullshit', 'jackass', 'twat', 'wanker', 'cock', 'pussy'
        ],
        'moderate': [
            'stupid', 'idiot', 'dumb', 'loser', 'hate', 'sucks', 'awful', 'terrible',
            'disgusting', 'pathetic', 'worthless', 'trash', 'garbage', 'scum',
            'die', 'dying', 'kill', 'killing', 'rape', 'violence', 'violent',
            'moron', 'stfu', 'shut up', 'fool', 'ugly', 'scammer', 'fraudster'
        ],
        'mild': [
            'bad', 'wrong', 'gross', 'suck', 'lame', 'weird', 'creepy',
            'annoying', 'irritating', 'rude', 'mean', 'nasty', 'clown'
        ]
    }

    # Normalize text (lowercase & basic character substitution like @ -> a, 1 -> i, ! -> i, 0 -> o)
    text_normalized = text.lower()
    char_map = {'@': 'a', '$': 's', '0': 'o', '1': 'i', '!': 'i', '3': 'e', '5': 's', '*': ''}
    for k, v in char_map.items():
        text_normalized = text_normalized.replace(k, v)

    matched_severe = []
    matched_moderate = []
    matched_mild = []

    # Use regex word boundaries or search in text
    for word in toxic_keywords['severe']:
        pattern = r'\b' + re.escape(word) + r'\b'
        if re.search(pattern, text_normalized) or word in text_normalized.replace(" ", ""):
            matched_severe.append(word)

    for word in toxic_keywords['moderate']:
        pattern = r'\b' + re.escape(word) + r'\b'
        if re.search(pattern, text_normalized):
            matched_moderate.append(word)

    for word in toxic_keywords['mild']:
        pattern = r'\b' + re.escape(word) + r'\b'
        if re.search(pattern, text_normalized):
            matched_mild.append(word)

    score = 0.0
    if matched_severe:
        score = min(0.8 + (len(matched_severe) * 0.1), 1.0)
    elif matched_moderate:
        score = min(0.5 + (len(matched_moderate) * 0.15), 0.95)
    elif matched_mild:
        score = min(0.2 + (len(matched_mild) * 0.1), 0.5)

    all_matched = matched_severe + matched_moderate + matched_mild
    is_offensive = (score >= 0.5) or bool(matched_severe) or bool(matched_moderate)

    print(f"DEBUG: Comment toxicity score: {score:.2f}, is_offensive: {is_offensive}, matched: {all_matched}")
    return score, is_offensive, all_matched


def detect_fake_news_keywords(text):
    """
    Detect fake news using:
    1. Google Fact Check API (with service account)
    2. Local AI detection (keyword patterns)
    3. Obfuscation detection (encoded/encrypted text)
    
    Returns (score, is_fake, is_spam)
    """
    
    # First, detect obfuscated/encoded text
    obfuscation_score, decoded_text = detect_obfuscation(text)
    
    # Use the decoded text for analysis
    analysis_text = decoded_text if decoded_text else text
    
    # Check for spam
    spam_keywords = [
        'click here', 'buy now', 'limited offer', 'act fast',
        'you won', 'congratulations', 'claim prize', 'free money'
    ]
    
    text_lower = analysis_text.lower()
    spam_count = sum(1 for word in spam_keywords if word in text_lower)
    is_spam = spam_count > 0
    
    if is_spam:
        print(f"DEBUG: Spam detected")
        return 0.8, False, True
    
    # Try Google Fact Check API first
    score, is_fake = check_claims_with_fact_check_api(analysis_text)
    
    # If API fails, use local AI
    if score is None:
        print("DEBUG: Falling back to local AI detection")
        score, is_fake = detect_fake_news_local_ai(analysis_text)
    
    # Boost score if obfuscation detected (suspicious behavior)
    if obfuscation_score > 0.5:
        print(f"DEBUG: Obfuscation detected! Boosting fake score.")
        score = min(score + 0.3, 1.0)  # Increase suspicion
    
    return score, is_fake, False


def analyze_toxicity(text):
    """
    Analyze toxicity using keyword-based detection (fallback)
    Returns toxicity score (0-1)
    """
    
    # For now, use keyword-based detection as fallback
    # (Google Perspective API is returning 404)
    return analyze_toxicity_keywords(text)


def analyze_toxicity_keywords(text):
    """
    Simple keyword-based toxicity detection
    Returns score (0-1)
    """
    
    toxic_keywords = {
        'severe': [
            'asshole', 'bastard', 'bitch', 'crap', 'damn', 'dammit', 'fuck', 'shit',
            'motherfucker', 'dickhead', 'retard', 'retarded', 'fag', 'faggot',
            'nigger', 'whore', 'slut', 'cunt', 'piss', 'pissed', 'hell'
        ],
        'moderate': [
            'stupid', 'idiot', 'dumb', 'loser', 'hate', 'sucks', 'awful', 'terrible',
            'disgusting', 'pathetic', 'worthless', 'trash', 'garbage', 'scum',
            'die', 'dying', 'kill', 'killing', 'rape', 'violence', 'violent'
        ],
        'mild': [
            'bad', 'wrong', 'ugly', 'gross', 'suck', 'lame', 'weird', 'creepy',
            'annoying', 'irritating', 'rude', 'mean', 'nasty'
        ]
    }
    
    text_lower = text.lower()
    
    score = 0.0
    
    # Check for severe toxicity (0.8-1.0)
    severe_count = sum(1 for word in toxic_keywords['severe'] if word in text_lower)
    if severe_count > 0:
        score = min(0.8 + (severe_count * 0.05), 1.0)
    
    # Check for moderate toxicity (0.5-0.8)
    if score < 0.5:
        moderate_count = sum(1 for word in toxic_keywords['moderate'] if word in text_lower)
        if moderate_count > 0:
            score = 0.5 + (moderate_count * 0.1)
    
    # Check for mild toxicity (0.2-0.5)
    if score < 0.2:
        mild_count = sum(1 for word in toxic_keywords['mild'] if word in text_lower)
        if mild_count > 0:
            score = 0.2 + (mild_count * 0.1)
    
    print(f"DEBUG: Toxicity keyword-based score: {score}")
    return min(score, 1.0)


def detect_fake_news_keywords(text):
    """
    Detect fake news using:
    1. Google Fact Check API (with service account)
    2. Local AI detection (keyword patterns) - fallback
    3. Obfuscation detection (encoded/encrypted text)
    
    Returns (score, is_fake, is_spam)
    """
    
    # First, detect obfuscated/encoded text
    obfuscation_score, decoded_text = detect_obfuscation(text)
    
    # Use the decoded text for analysis
    analysis_text = decoded_text if decoded_text else text
    
    # Check for spam
    spam_keywords = [
        'click here', 'buy now', 'limited offer', 'act fast',
        'you won', 'congratulations', 'claim prize', 'free money'
    ]
    
    text_lower = analysis_text.lower()
    spam_count = sum(1 for word in spam_keywords if word in text_lower)
    is_spam = spam_count > 0
    
    if is_spam:
        print(f"DEBUG: Spam detected")
        return 0.8, False, True
    
    # Try Google Fact Check API first
    score, is_fake = check_claims_with_fact_check_api(analysis_text)
    
    # If API fails, use local AI
    if score is None:
        print("DEBUG: Fact Check API unavailable, falling back to local AI detection")
        score, is_fake = detect_fake_news_local_ai(analysis_text)
    
    # Boost score if obfuscation detected (suspicious behavior)
    if obfuscation_score > 0.5:
        print(f"DEBUG: Obfuscation detected! Boosting fake score.")
        score = min(score + 0.3, 1.0)  # Increase suspicion
    
    return score, is_fake, False


def check_claims_with_fact_check_api(text):
    """
    Use Google Fact Check API to verify text claims
    Service account handles authentication
    Returns (score, is_fake) or (None, None) on error
    """
    
    # Google Fact Check API endpoint
    url = "https://factchecktools.googleapis.com/v1alpha1/claims:search"
    
    # Extract key phrases from text
    query = text[:100] if len(text) > 100 else text
    
    # Build params
    params = {
        'query': query,
        'languageCode': 'en'
    }
    
    try:
        print(f"DEBUG: Searching Google Fact Check API for: {query[:50]}...")
        response = requests.get(url, params=params, timeout=5)
        print(f"DEBUG: Fact Check API status: {response.status_code}")
        
        if response.status_code != 200:
            print(f"DEBUG: API returned {response.status_code}")
            return None, None  # Signal to use fallback
        
        result = response.json()
        print(f"DEBUG: API Response keys: {result.keys() if isinstance(result, dict) else 'Not a dict'}")
        
        # Check if claims were found
        if 'claims' in result and len(result['claims']) > 0:
            claims = result['claims']
            print(f"DEBUG: Found {len(claims)} fact-checked claims")
            
            # Analyze the claims
            fake_count = 0
            true_count = 0
            disputed_count = 0
            
            for claim in claims[:5]:  # Check top 5 claims
                if 'claimReview' in claim and len(claim['claimReview']) > 0:
                    review = claim['claimReview'][0]
                    rating = review.get('textualRating', '').lower()
                    
                    print(f"DEBUG: Found claim: {claim.get('text', '')[:50]}... Rating: {rating}")
                    
                    if 'false' in rating or 'incorrect' in rating or 'no' in rating or 'debunked' in rating:
                        fake_count += 1
                    elif 'true' in rating or 'correct' in rating or 'yes' in rating or 'verified' in rating:
                        true_count += 1
                    else:
                        disputed_count += 1
            
            # Calculate score
            total_reviews = fake_count + true_count + disputed_count
            if total_reviews > 0:
                is_fake = fake_count > (true_count + disputed_count)
                # Score: higher = more fake (0.1 to 0.9)
                if is_fake:
                    score = 0.6 + (fake_count / total_reviews) * 0.3  # 0.6-0.9
                else:
                    score = 0.1 + (disputed_count / total_reviews) * 0.2  # 0.1-0.3
                
                print(f"DEBUG: Fact Check API result - Score: {score:.2f}, Is Fake: {is_fake}")
                return score, is_fake
        
        # No fact checks found
        print(f"DEBUG: No fact checks found for this claim")
        return 0.2, False
        
    except Exception as e:
        print(f"Error calling Fact Check API: {e}")
        import traceback
        traceback.print_exc()
        # Return None to signal fallback to local AI
        return None, None


def detect_fake_news_local_ai(text):
    """
    Detect fake news using BERT AI model
    Uses Hugging Face transformers for zero-shot classification
    Returns (score, is_fake)
    """
    
    # Try using BERT first
    if BERT_AVAILABLE and classifier:
        try:
            print(f"DEBUG: Using BERT model for fake news detection")
            
            # Define candidate labels for classification
            candidate_labels = [
                "misinformation and fake news",
                "legitimate and factual information",
                "conspiracy theory",
                "verified scientific fact",
                "unverified claim"
            ]
            
            # Classify the text
            result = classifier(text, candidate_labels, multi_class=False)
            
            print(f"DEBUG: BERT Classification: {result}")
            
            # Extract scores
            labels = result['labels']
            scores = result['scores']
            top_label = labels[0]
            top_score = scores[0]
            
            # Determine if fake based on classification
            fake_indicators = ["misinformation and fake news", "conspiracy theory", "unverified claim"]
            credible_indicators = ["legitimate and factual information", "verified scientific fact"]
            
            if top_label in fake_indicators:
                # High confidence fake news
                score = 0.6 + (top_score * 0.3)  # 0.6-0.9 range
                is_fake = True
                print(f"DEBUG: BERT detected FAKE NEWS - Label: {top_label}, Score: {score:.2f}")
            elif top_label in credible_indicators:
                # Credible information
                score = 0.1 + ((1 - top_score) * 0.2)  # 0.1-0.3 range
                is_fake = False
                print(f"DEBUG: BERT detected CREDIBLE - Label: {top_label}, Score: {score:.2f}")
            else:
                # Mixed or uncertain
                score = 0.4 + (top_score * 0.1)
                is_fake = top_score > 0.5
                print(f"DEBUG: BERT uncertain - Label: {top_label}, Score: {score:.2f}")
            
            return score, is_fake
            
        except Exception as e:
            print(f"ERROR in BERT detection: {e}")
            # Fall back to keyword detection
            return detect_fake_news_keywords_fallback(text)
    
    # Fallback to keyword detection if BERT not available
    print(f"DEBUG: BERT not available, using keyword fallback")
    return detect_fake_news_keywords_fallback(text)


def detect_fake_news_keywords_fallback(text):
    """
    Fallback keyword-based detection if BERT unavailable
    """
    score = 0.0
    
    # Obvious false claims
    definite_false_claims = {
        'moon landing': ['fake', 'hoax', 'never happened', 'fabricated'],
        'earth': ['flat', 'hollow'],
        'vaccine': ['poison', 'microchip', 'tracking device'],
        'covid': ['5g', 'bioweapon', 'lab created to'],
        'election': ['rigged', 'stolen', 'fraudulent'],
        'government': ['cover up', 'conspiracy', 'false flag'],
    }
    
    text_lower = text.lower()
    
    for topic, keywords in definite_false_claims.items():
        if topic in text_lower:
            keyword_count = sum(1 for kw in keywords if kw in text_lower)
            if keyword_count > 0:
                score = min(0.7 + (keyword_count * 0.1), 1.0)
                print(f"DEBUG: Keyword fallback - Found suspicious claim about '{topic}'")
                return score, True
    
    # Misinformation keywords
    misinformation_keywords = [
        'fake', 'hoax', 'false', 'conspiracy', 'propaganda',
        'debunked', 'misinformation', 'satire', 'parody',
        'allegedly', 'unverified', 'rumor', 'claimed without evidence'
    ]
    
    misinformation_count = sum(1 for word in misinformation_keywords if word in text_lower)
    if misinformation_count > 2:
        score = 0.5 + (misinformation_count * 0.05)
        return min(score, 1.0), True
    elif misinformation_count > 0:
        score = 0.3 + (misinformation_count * 0.1)
    
    # Credibility boosters
    credibility_keywords = ['according to', 'research shows', 'study found', 'evidence', 'verified']
    credibility_count = sum(1 for word in credibility_keywords if word in text_lower)
    if credibility_count > 1:
        score = max(score - 0.2, 0.0)
    
    is_fake = score > 0.4
    print(f"DEBUG: Keyword fallback - Score: {score:.2f}, Is Fake: {is_fake}")
    return score, is_fake


def detect_obfuscation(text):
    """
    Detect if text is obfuscated/encrypted (ROT13, Base64, special char replacements)
    Returns (obfuscation_score, decoded_text)
    obfuscation_score: 0-1 (0 = normal, 1 = highly obfuscated)
    """
    
    obfuscation_score = 0.0
    decoded_text = None
    
    print(f"DEBUG: Checking for obfuscation in: {text[:50]}...")
    
    # 1. Check for Base64 encoding
    try:
        if is_likely_base64(text):
            decoded = base64.b64decode(text).decode('utf-8')
            print(f"DEBUG: Base64 detected! Decoded: {decoded[:50]}")
            obfuscation_score = 0.7
            decoded_text = decoded
            return obfuscation_score, decoded_text
    except:
        pass
    
    # 2. Check for ROT13 encoding
    rot13_result = try_rot13(text)
    if rot13_result and is_suspicious_rot13(rot13_result):
        print(f"DEBUG: ROT13 detected! Decoded: {rot13_result[:50]}")
        obfuscation_score = 0.6
        decoded_text = rot13_result
        return obfuscation_score, decoded_text
    
    # 3. Check for character replacements (@ = a, 1 = i, 3 = e, etc)
    char_replacement_score = detect_char_replacements(text)
    if char_replacement_score > 0.5:
        decoded = decode_char_replacements(text)
        print(f"DEBUG: Character replacements detected! Decoded: {decoded[:50]}")
        obfuscation_score = char_replacement_score
        decoded_text = decoded
        return obfuscation_score, decoded_text
    
    # 4. Check for excessive spacing/symbols (text obfuscation)
    if detect_excessive_spacing(text):
        print(f"DEBUG: Excessive spacing detected!")
        obfuscation_score = 0.4
        decoded_text = clean_spacing(text)
        return obfuscation_score, decoded_text
    
    return obfuscation_score, decoded_text


def is_likely_base64(s):
    """Check if string is likely Base64 encoded"""
    try:
        if isinstance(s, str):
            s_bytes = bytes(s, 'utf-8')
        elif isinstance(s, bytes):
            s_bytes = s
        else:
            return False
        return base64.b64encode(base64.b64decode(s_bytes)) == s_bytes
    except:
        return False


def try_rot13(text):
    """Try ROT13 decoding"""
    import codecs
    try:
        return codecs.encode(text, 'rot_13')
    except:
        return None


def is_suspicious_rot13(decoded):
    """Check if ROT13 decoded text looks like real words"""
    suspicious_words = ['fake', 'hoax', 'false', 'conspiracy', 'lie', 'propaganda', 'fraud']
    return any(word in decoded.lower() for word in suspicious_words)


def detect_char_replacements(text):
    """Detect character replacement obfuscation (@ = a, 1 = i, etc)"""
    replacement_patterns = {
        '@': 'a', '4': 'a',
        '3': 'e', '€': 'e',
        '1': 'i', '!': 'i',
        '0': 'o', 'ø': 'o',
        '5': 's', '$': 's',
        '7': 't',
        '8': 'b',
        '9': 'g',
    }
    
    count = sum(1 for char in text if char in replacement_patterns)
    score = min(count / max(len(text), 1), 1.0)
    return score


def decode_char_replacements(text):
    """Decode character replacements"""
    replacement_patterns = {
        '@': 'a', '4': 'a',
        '3': 'e', '€': 'e',
        '1': 'i', '!': 'i',
        '0': 'o', 'ø': 'o',
        '5': 's', '$': 's',
        '7': 't',
        '8': 'b',
        '9': 'g',
    }
    
    decoded = text
    for obfuscated, real in replacement_patterns.items():
        decoded = decoded.replace(obfuscated, real)
    return decoded


def detect_excessive_spacing(text):
    """Detect excessive spaces or symbols between words"""
    # Check for patterns like "word   word" or "w-o-r-d"
    excessive_spaces = len(re.findall(r'\s{3,}', text)) > 2  # 3+ spaces instead of 2+
    excessive_dashes = len(re.findall(r'-{2,}', text)) > 2
    spaced_letters = len(re.findall(r'\w\s\w\s\w', text)) > len(text) * 0.1  # More specific pattern
    
    return excessive_spaces or excessive_dashes or spaced_letters


def clean_spacing(text):
    """Remove excessive spacing"""
    cleaned = re.sub(r'\s+', ' ', text)  # Multiple spaces to single
    cleaned = re.sub(r'-+', '', cleaned)  # Remove dashes
    cleaned = re.sub(r'\s(?=\w\s)', '', cleaned)  # Remove spaced letters
    return cleaned


def check_claims_with_fact_check_api(text):
    """
    Use Google Fact Check API to verify text claims
    Returns (score, is_fake)
    """
    
    # Google Fact Check API endpoint (FREE)
    url = "https://factchecktools.googleapis.com/v1alpha1/claims:search"
    
    # Extract key phrases from text (limit to first 100 chars for API)
    query = text[:100] if len(text) > 100 else text
    
    params = {
        'query': query,
        'languageCode': 'en'
    }
    
    # Try adding API key if available
    api_key = settings.GOOGLE_API_KEY
    if api_key:
        params['key'] = api_key
        print(f"DEBUG: Using API key for Fact Check")
    
    try:
        print(f"DEBUG: Searching Fact Check API for: {query[:50]}...")
        response = requests.get(url, params=params, timeout=5)
        print(f"DEBUG: Fact Check API status: {response.status_code}")
        
        if response.status_code == 403:
            print(f"DEBUG: 403 Forbidden - trying alternative approach")
            # Try without key or with simpler query
            params_simple = {'query': query.split()[0:3], 'languageCode': 'en'}
            response = requests.get(url, params=params_simple, timeout=5)
            print(f"DEBUG: Retry status: {response.status_code}")
        
        result = response.json()
        print(f"DEBUG: API Response: {result}")
        
        # Check if claims were found
        if 'claims' in result and len(result['claims']) > 0:
            claims = result['claims']
            
            # Analyze the claims
            fake_count = 0
            true_count = 0
            disputed_count = 0
            
            for claim in claims[:5]:  # Check top 5 claims
                if 'claimReview' in claim and len(claim['claimReview']) > 0:
                    review = claim['claimReview'][0]
                    rating = review.get('textualRating', '').lower()
                    
                    print(f"DEBUG: Found claim: {claim.get('text', '')[:50]}... Rating: {rating}")
                    
                    if 'false' in rating or 'incorrect' in rating or 'no' in rating:
                        fake_count += 1
                    elif 'true' in rating or 'correct' in rating or 'yes' in rating:
                        true_count += 1
                    else:
                        disputed_count += 1
            
            # Calculate score
            total_reviews = fake_count + true_count + disputed_count
            if total_reviews > 0:
                is_fake = fake_count > (true_count + disputed_count)
                # Score: higher = more fake (0.1 to 0.9)
                if is_fake:
                    score = 0.5 + (fake_count / total_reviews) * 0.4
                else:
                    score = 0.1 + (disputed_count / total_reviews) * 0.3
                
                print(f"DEBUG: Fact Check result - Score: {score}, Is Fake: {is_fake}")
                return score, is_fake
        
        # No fact checks found - assume credible (low score)
        print(f"DEBUG: No fact checks found for this claim")
        return 0.2, False
        
    except Exception as e:
        print(f"Error calling Fact Check API: {e}")
        import traceback
        traceback.print_exc()
        # Fallback: use keyword detection
        return fallback_fake_news_keywords(text)


def fallback_fake_news_keywords(text):
    """
    Fallback keyword-based detection if API fails
    """
    fake_keywords = [
        'fake', 'hoax', 'false', 'conspiracy', 'propaganda',
        'debunked', 'misinformation', 'satire', 'parody',
        'allegedly', 'unverified', 'rumor', 'claimed'
    ]
    
    text_lower = text.lower()
    fake_count = sum(1 for word in fake_keywords if word in text_lower)
    
    score = min(fake_count * 0.2, 1.0)
    is_fake = fake_count > 2
    
    print(f"DEBUG: Using fallback keyword detection - Score: {score}, Is Fake: {is_fake}")
    return score, is_fake


def calculate_credibility_score(text):
    """
    Calculate credibility score based on text quality
    Returns score (0-1, where 1 = most credible)
    """
    
    score = 0.5  # Start at neutral
    
    # Length check: Longer, detailed posts are more credible
    if len(text) > 500:
        score += 0.2
    elif len(text) > 200:
        score += 0.1
    
    # Check for sources/links
    if 'http' in text or 'link' in text.lower():
        score += 0.15
    
    # Check for citations
    if 'according' in text.lower() or 'source' in text.lower():
        score += 0.1
    
    # Penalize for CAPS (aggressive/untrustworthy)
    caps_ratio = sum(1 for c in text if c.isupper()) / max(len(text), 1)
    if caps_ratio > 0.5:
        score -= 0.2
    
    # Penalize for obfuscation
    obfuscation_score, _ = detect_obfuscation(text)
    if obfuscation_score > 0.5:
        score -= 0.3
    
    # Cap score between 0 and 1
    return max(0, min(score, 1.0))


def verify_claim_with_bert(text):
    """
    Verify a claim using BERT AI model (Grok-like bot response).
    Returns detailed explanation with category and confidence.
    
    Returns:
    {
        'is_fake': bool,
        'confidence': float (0-1),
        'category': str (misinformation|conspiracy|unverified|legitimate|partially_true),
        'explanation': str (detailed explanation),
        'sources': str (suggested references),
    }
    """
    
    # First, check for obvious misinformation keywords
    obvious_fake_keywords = {
        'moon landing': ['fake', 'hoax', 'never happened', 'fabricated', 'fake and never'],
        'earth': ['flat', 'hollow'],
        '9/11': ['inside job', 'false flag'],
        'vaccine': ['poison', 'microchip', 'tracking'],
    }
    
    text_lower = text.lower()
    for topic, keywords in obvious_fake_keywords.items():
        if topic in text_lower:
            for keyword in keywords:
                if keyword in text_lower:
                    print(f"DEBUG: Obvious misinformation detected: {topic} + {keyword}")
                    return {
                        'is_fake': True,
                        'confidence': 0.95,
                        'category': 'misinformation',
                        'explanation': generate_misinformation_explanation(text, 0.95),
                        'sources': generate_sources(text, 'misinformation')
                    }
    
    if not BERT_AVAILABLE or classifier is None:
        print("DEBUG: BERT not available, using keyword detection")
        return verify_claim_with_keywords(text)
    
    try:
        print(f"DEBUG: Using BERT model for claim verification: {text[:50]}...")
        
        # Define categories for zero-shot classification
        categories = [
            'misinformation and fake news',
            'conspiracy theory',
            'unverified claim',
            'legitimate information',
            'partially true but misleading'
        ]
        
        # Run BERT classification
        result = classifier(text, categories, multi_class=False)
        
        top_label = result['labels'][0]
        confidence = result['scores'][0]
        
        print(f"DEBUG: BERT result - Label: {top_label}, Confidence: {confidence:.2f}")
        
        # Map BERT output to our categories
        category_map = {
            'misinformation and fake news': 'misinformation',
            'conspiracy theory': 'conspiracy',
            'unverified claim': 'unverified',
            'legitimate information': 'legitimate',
            'partially true but misleading': 'partially_true'
        }
        
        category = category_map.get(top_label, 'unverified')
        is_fake = category in ['misinformation', 'conspiracy', 'partially_true']
        
        # Generate detailed explanations based on category
        explanation_map = {
            'misinformation': generate_misinformation_explanation(text, confidence),
            'conspiracy': generate_conspiracy_explanation(text, confidence),
            'unverified': generate_unverified_explanation(text, confidence),
            'legitimate': generate_legitimate_explanation(text, confidence),
            'partially_true': generate_partially_true_explanation(text, confidence)
        }
        
        explanation = explanation_map.get(category, "Unable to determine claim accuracy.")
        sources = generate_sources(text, category)
        
        return {
            'is_fake': is_fake,
            'confidence': round(confidence, 3),
            'category': category,
            'explanation': explanation,
            'sources': sources
        }
        
    except Exception as e:
        print(f"ERROR in BERT verification: {e}")
        import traceback
        traceback.print_exc()
        return verify_claim_with_keywords(text)


def verify_claim_with_keywords(text):
    """Fallback keyword-based verification"""
    
    text_lower = text.lower()
    
    # Check for conspiracy keywords
    conspiracy_keywords = ['cover up', 'conspiracy', 'secret government', 'illuminati', 'deep state', 'new world order']
    conspiracy_count = sum(1 for kw in conspiracy_keywords if kw in text_lower)
    
    # Check for misinformation keywords
    misinformation_keywords = ['fake', 'hoax', 'false', 'propaganda', 'fabricated', 'debunked']
    misinformation_count = sum(1 for kw in misinformation_keywords if kw in text_lower)
    
    # Moon landing specific
    if 'moon landing' in text_lower:
        explanation = (
            "The moon landing (Apollo 11 in 1969) is one of the most well-documented events in history. "
            "It was witnessed by thousands of people, supported by extensive evidence including moon rocks, "
            "retroreflectors left on the moon, and independent verification by other countries including the USSR. "
            "Any claim that it was 'fake' contradicts decades of scientific evidence."
        )
        sources = "NASA Apollo 11 Mission | Independent Soviet Verification | Moon Rocks Analysis"
        return {
            'is_fake': True,
            'confidence': 0.95,
            'category': 'misinformation',
            'explanation': explanation,
            'sources': sources
        }
    
    # General keyword assessment
    if misinformation_count > 2 or conspiracy_count > 1:
        explanation = "This claim contains multiple indicators of misinformation or conspiracy thinking."
        category = 'conspiracy' if conspiracy_count > 1 else 'misinformation'
        return {
            'is_fake': True,
            'confidence': 0.7,
            'category': category,
            'explanation': explanation,
            'sources': "Fact-checking organizations | Snopes | PolitiFact | Reuters Fact Check"
        }
    
    # Default to unverified
    return {
        'is_fake': False,
        'confidence': 0.3,
        'category': 'unverified',
        'explanation': "This claim could not be verified using available information. Seek credible sources.",
        'sources': "Academic databases | News archives | Expert analysis"
    }


def generate_misinformation_explanation(text, confidence):
    """Generate detailed explanation for misinformation"""
    
    return (
        f"This claim has been identified as misinformation with {confidence:.1%} confidence. "
        "The statement contains elements that are factually incorrect or deliberately misleading. "
        "Please refer to fact-checking organizations and credible news sources for accurate information. "
        "Common indicators of misinformation include: exaggeration, false attribution, out-of-context information, and fabricated evidence."
    )


def generate_conspiracy_explanation(text, confidence):
    """Generate detailed explanation for conspiracy theories"""
    
    return (
        f"This claim shows characteristics of a conspiracy theory with {confidence:.1%} confidence. "
        "Conspiracy theories often rely on speculation, cherry-picked evidence, and distrust of institutions. "
        "While healthy skepticism is important, this claim lacks credible evidence from mainstream sources. "
        "Consider multiple independent sources and expert consensus before accepting such claims."
    )


def generate_unverified_explanation(text, confidence):
    """Generate detailed explanation for unverified claims"""
    
    return (
        f"This claim is currently unverified with {confidence:.1%} confidence level. "
        "There is insufficient available evidence to definitively confirm or deny this statement. "
        "We recommend seeking additional credible sources and waiting for expert analysis or fact-checking before sharing."
    )


def generate_legitimate_explanation(text, confidence):
    """Generate detailed explanation for legitimate information"""
    
    return (
        f"This claim appears to be legitimate information with {confidence:.1%} confidence. "
        "It aligns with established facts and credible sources. "
        "However, always cross-reference with multiple reliable sources to ensure complete accuracy."
    )


def generate_partially_true_explanation(text, confidence):
    """Generate detailed explanation for partially true claims"""
    
    return (
        f"This claim is partially true but may be misleading with {confidence:.1%} confidence. "
        "While some elements may be accurate, the overall statement contains exaggerations or omits important context. "
        "Context matters significantly - a true fact presented in a misleading way is still misleading."
    )


def generate_sources(text, category):
    """Generate relevant sources based on category and topic"""
    
    # Detect topic from text
    text_lower = text.lower()
    
    if 'moon' in text_lower or 'space' in text_lower:
        return "NASA | ESA | JAXA | Smithsonian Institution | University space research centers"
    elif 'vaccine' in text_lower or 'health' in text_lower:
        return "CDC | WHO | FDA | Medical journals | Johns Hopkins | Mayo Clinic"
    elif 'election' in text_lower or 'vote' in text_lower:
        return "Election officials | Associated Press | Reuters | Ballotpedia | Official government records"
    elif 'covid' in text_lower or 'pandemic' in text_lower:
        return "CDC | WHO | NIH | Peer-reviewed medical journals | Johns Hopkins tracker"
    else:
        return "Snopes | PolitiFact | Reuters Fact Check | AP Fact Check | FactCheck.org"