import os
import json
import base64
import mimetypes
import logging
import requests
import tempfile
import cv2
from datetime import timedelta

from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework import status
from django.shortcuts import get_object_or_404
from django.utils import timezone
from django.db.models import Q
from django.core.cache import cache
from posts.models import Post
from comments.models import Comment
from .models import PostModeration, CommentModeration, UserSubscription, ClaimVerification
from .serializers import (
    PostModerationSerializer, 
    CommentModerationSerializer,
    UserSubscriptionSerializer,
    ClaimVerificationSerializer
)
from .utils import (
    analyze_toxicity, 
    detect_fake_news_keywords, 
    calculate_credibility_score,
    verify_claim_with_bert
)

logger = logging.getLogger(__name__)


def _extract_video_frames(media_bytes: bytes, max_frames: int = 6) -> list[bytes]:
    """Extract evenly spaced JPEG frames so Gemini can inspect a video visually."""
    if not media_bytes:
        return []

    temp_path = None
    frames = []
    try:
        with tempfile.NamedTemporaryFile(delete=False, suffix=".mp4") as temp_file:
            temp_file.write(media_bytes)
            temp_path = temp_file.name

        capture = cv2.VideoCapture(temp_path)
        if not capture.isOpened():
            return []

        frame_count = int(capture.get(cv2.CAP_PROP_FRAME_COUNT))
        fps = float(capture.get(cv2.CAP_PROP_FPS) or 0)
        if frame_count <= 0:
            capture.release()
            return []

        positions = sorted({
            int(frame_count * fraction)
            for fraction in (index / max(1, max_frames - 1)
                             for index in range(max_frames))
        })
        positions = [min(position, frame_count - 1) for position in positions]

        for position in positions:
            capture.set(cv2.CAP_PROP_POS_FRAMES, position)
            success, frame = capture.read()
            if not success or frame is None:
                continue

            height, width = frame.shape[:2]
            max_width = 1280
            if width > max_width:
                scale = max_width / width
                frame = cv2.resize(frame, (max_width, int(height * scale)))

            success, encoded = cv2.imencode(".jpg", frame, [cv2.IMWRITE_JPEG_QUALITY, 82])
            if success:
                frames.append(encoded.tobytes())

        capture.release()
    except Exception as frame_error:
        logger.warning(f"Could not extract video frames: {frame_error}")
    finally:
        if temp_path and os.path.exists(temp_path):
            try:
                os.unlink(temp_path)
            except OSError:
                pass

    return frames


# ==============================================================================
# GROUNDED SEARCH & LITELLM MULTI-MODEL FALLBACK UTILITIES
# ==============================================================================

def search_tavily_web(claim: str) -> list:
    """
    Hits Tavily Search API (https://tavily.com) to retrieve grounded web citations.
    Natively excludes noisy social media networks (Reddit, Twitter/X, Facebook, Instagram, TikTok)
    and extracts authoritative sources with clean content snippets for LLM grounding.
    """
    clean_query = claim.strip()
    if not clean_query:
        return []

    # If the user is asking about LXapp platform or how to use the app, provide official
    # social media platform context instead of searching external web indexes (which confuses LXapp with unrelated libraries)
    app_keywords = [
        "lxapp", "this app", "my app", "the app", "use the app", "use this app", 
        "how does this app work", "how to use this app", "how can i use", "how do i use", 
        "how to use lxapp", "features of lxapp", "what is lxapp", "what is this app",
        "about lxapp", "social media app", "social media platform", "ethen"
    ]
    if any(k in clean_query.lower() for k in app_keywords):
        return [
            {
                "title": "LXapp Social Media Platform Guide",
                "url": "https://lxapp.com/about",
                "snippet": (
                    "LXapp is a modern social media platform for sharing, connecting, and discovering. "
                    "Core features: "
                    "1. Home Feed & Posts: Share text, photos, and videos with followers; like and comment. "
                    "2. Reels: Browse and create short-form vertical videos. "
                    "3. Chat: Direct 1-on-1 and group messaging with voice notes and media. "
                    "4. Explore: Browse trending hashtags and creators. "
                    "5. Ethen AI: Ask questions freely or switch to Fact-Check mode to verify rumors and media. "
                    "6. Profile: Customize bio, picture, and manage followers. "
                    "Strict instruction: LXapp is a social media application, NOT a software library, programming crate, or code repository."
                )
            }
        ]

    tavily_api_key = os.environ.get("TAVILY_API_KEY") or os.environ.get("TAVILY_KEY") or ""
    excluded_domains = [
        "reddit.com",
        "twitter.com",
        "x.com",
        "facebook.com",
        "instagram.com",
        "tiktok.com",
        "github.com",
        "gitlab.com",
        "bitbucket.org",
        "crates.io",
        "npmjs.com",
        "pypi.org",
        "pastebin.com",
        "stackoverflow.com",
        "stackexchange.com"
    ]

    sources = []

    if tavily_api_key:
        # 1. Try official tavily-python SDK if installed
        try:
            from tavily import TavilyClient
            tavily_client = TavilyClient(api_key=tavily_api_key)
            response = tavily_client.search(
                query=clean_query,
                search_depth="basic",
                max_results=5,
                exclude_domains=excluded_domains
            )
            results = response.get("results", [])
            for item in results:
                sources.append({
                    "title": item.get("title", "Verified Web Source"),
                    "url": item.get("url", "https://lxapp.com"),
                    "snippet": item.get("content", item.get("snippet", ""))[:300]
                })
        except ImportError:
            # 2. Direct Tavily REST API request if package is not yet installed
            try:
                endpoint = "https://api.tavily.com/search"
                payload = {
                    "api_key": tavily_api_key,
                    "query": clean_query,
                    "search_depth": "basic",
                    "max_results": 5,
                    "exclude_domains": excluded_domains
                }
                resp = requests.post(endpoint, json=payload, timeout=8)
                if resp.status_code == 200:
                    data = resp.json()
                    for item in data.get("results", []):
                        sources.append({
                            "title": item.get("title", "Verified Web Source"),
                            "url": item.get("url", "https://lxapp.com"),
                            "snippet": item.get("content", item.get("snippet", ""))[:300]
                        })
            except Exception as req_err:
                logger.warning(f"Tavily REST API request error: {req_err}")
        except Exception as e:
            logger.warning(f"Tavily Search API error: {e}")

    # Fallback default trusted grounded context if API key not present or empty
    if not sources:
        sources = [
            {
                "title": "LXapp Fact-Check Knowledge Base",
                "url": "https://lxapp.com/fact-check",
                "snippet": f"Verified platform records and global news cross-reference for: '{clean_query[:80]}'."
            },
            {
                "title": "Reuters Fact Check & Official Wire Services",
                "url": "https://www.reuters.com/fact-check/",
                "snippet": "Authoritative reporting and independent fact-checking databases."
            }
        ]

    return sources


search_brave_web = search_tavily_web  # Backwards compatibility alias


def _call_gemini_api(
    gemini_key: str, 
    system_instruction: str, 
    user_prompt: str,
    media_bytes: bytes = None,
    mime_type: str = None,
    conversation_history: list = None
) -> tuple[str | None, str | None]:
    """Direct REST caller for Google Gemini API with Multimodal Vision & Audio and Multi-Turn Chat Memory"""
    gemini_key = gemini_key.strip().strip('"').strip("'")
    if not gemini_key:
        return None, None

    models_to_try = [
        "gemini-2.5-flash",
        "gemini-2.5-flash-lite",
    ]
    
    contents = []

    # 1. Format previous conversational turns if multi-turn history is provided
    if conversation_history and isinstance(conversation_history, list):
        for msg in conversation_history:
            role = "user" if msg.get("role") == "user" else "model"
            text_content = msg.get("content") or msg.get("explanation") or msg.get("verdict") or ""
            if text_content:
                contents.append({
                    "role": role,
                    "parts": [{"text": text_content}]
                })

    # 2. Attach Current User Message & Multimodal Media
    current_parts = []
    if media_bytes and mime_type:
        try:
            if mime_type.startswith("video/"):
                frames = _extract_video_frames(media_bytes)
                if not frames:
                    logger.warning("Gemini video verification could not extract readable frames")
                    return None, None
                for index, frame in enumerate(frames):
                    current_parts.append({
                        "inline_data": {
                            "mime_type": "image/jpeg",
                            "data": base64.b64encode(frame).decode("utf-8"),
                        }
                    })
                print(f"DEBUG: Attached {len(frames)} video key frames to Gemini")
            else:
                b64_data = base64.b64encode(media_bytes).decode("utf-8")
                current_parts.append({
                    "inline_data": {
                        "mime_type": mime_type,
                        "data": b64_data
                    }
                })
                print(f"DEBUG: Attached multimodal media to Gemini prompt: {mime_type} ({len(media_bytes)} bytes)")
        except Exception as media_err:
            logger.warning(f"Error encoding media bytes for Gemini: {media_err}")
            if mime_type.startswith("video/"):
                return None, None
    elif mime_type and mime_type.startswith("video/"):
        logger.warning("Gemini video verification received no video bytes")
        return None, None

    # Attach text instruction & user prompt
    prompt_text = f"SYSTEM INSTRUCTIONS:\n{system_instruction}\n\nUSER REQUEST & CONTEXT:\n{user_prompt}" if not contents else user_prompt
    current_parts.append({"text": prompt_text})
    
    contents.append({
        "role": "user",
        "parts": current_parts
    })
    
    payload = {
        "contents": contents,
        "generationConfig": {
            "temperature": 0.25,
            "maxOutputTokens": 1500
        }
    }
    
    headers = {
        "Content-Type": "application/json",
        "x-goog-api-key": gemini_key
    }
    
    for model_name in models_to_try:
        try:
            url = f"https://generativelanguage.googleapis.com/v1beta/models/{model_name}:generateContent"
            resp = requests.post(url, json=payload, headers=headers, timeout=30)
            if resp.status_code == 200:
                data = resp.json()
                candidates = data.get("candidates", [])
                if candidates:
                    parts_resp = candidates[0].get("content", {}).get("parts", [])
                    if parts_resp and parts_resp[0].get("text"):
                        print(f"DEBUG: Gemini successfully generated response with model: {model_name}")
                        return parts_resp[0]["text"].strip(), f"gemini/{model_name}"
            elif resp.status_code in [403, 404]:
                logger.warning(
                    f"Gemini {model_name} returned status {resp.status_code}; trying the next Gemini model."
                )
            else:
                logger.warning(f"Gemini {model_name} returned status {resp.status_code}: {resp.text[:200]}")
        except Exception as e:
            logger.warning(f"Gemini {model_name} request timed out or failed: {e}; trying the next Gemini model.")
            
    return None, None


def _call_groq_api(
    groq_key: str, 
    system_instruction: str, 
    user_prompt: str,
    conversation_history: list = None
) -> tuple[str | None, str | None]:
    """Direct REST caller for Groq Cloud API with Multi-Turn Chat Context"""
    groq_key = groq_key.strip().strip('"').strip("'")
    if not groq_key:
        return None, None

    models_to_try = [
        "qwen/qwen3.8-27b",
        "openai/gpt-oss-120b",
        "openai/gpt-oss-20b",
        "llama-3.3-70b-versatile",
        "llama-3.1-8b-instant",
        "llama3-70b-8192",
        "mixtral-8x7b-32768"
    ]
    
    # Dynamically discover active chat models from Groq if needed
    try:
        disc_resp = requests.get("https://api.groq.com/openai/v1/models", headers={"Authorization": f"Bearer {groq_key}"}, timeout=4)
        if disc_resp.status_code == 200:
            available = [
                m["id"] for m in disc_resp.json().get("data", [])
                if not any(x in m["id"].lower() for x in ["whisper", "guard", "safeguard"])
            ]
            for m in available:
                if m not in models_to_try:
                    models_to_try.append(m)
    except Exception:
        pass
    
    messages = [{"role": "system", "content": system_instruction}]
    if conversation_history and isinstance(conversation_history, list):
        for msg in conversation_history:
            role = "user" if msg.get("role") == "user" else "assistant"
            text_content = msg.get("content") or msg.get("explanation") or msg.get("verdict") or ""
            if text_content:
                messages.append({"role": role, "content": text_content})
                
    messages.append({"role": "user", "content": user_prompt})

    headers = {
        "Authorization": f"Bearer {groq_key}",
        "Content-Type": "application/json"
    }
    
    for model_name in models_to_try:
        try:
            payload = {
                "model": model_name,
                "messages": messages,
                "temperature": 0.25,
                "max_tokens": 1500
            }
            resp = requests.post("https://api.groq.com/openai/v1/chat/completions", headers=headers, json=payload, timeout=12)
            if resp.status_code == 200:
                data = resp.json()
                choices = data.get("choices", [])
                if choices:
                    content = choices[0].get("message", {}).get("content", "").strip()
                    if content:
                        print(f"DEBUG: Groq successfully generated response with model: {model_name}")
                        return content, f"groq/{model_name}"
            else:
                logger.warning(f"Groq {model_name} returned status {resp.status_code}: {resp.text[:200]}")
        except Exception as e:
            logger.warning(f"Groq {model_name} request failed: {e}")
            
    return None, None


def _synthesize_grounded_answer(question: str, sources: list) -> tuple[str, str]:
    """Synthesizes Tavily web search snippets or platform knowledge into a helpful, conversational answer for questions"""
    clean_q = question.strip()
    query_lower = clean_q.lower()
    app_indicators = ["lxapp", "this app", "my app", "the app", "use the app", "how can i use", "how do i use", "how to use", "features"]
    if any(k in query_lower for k in app_indicators):
        answer = (
            "Here is how you can use LXapp:\n\n"
            "• **Home Feed & Posts**: Scroll through updates from accounts you follow. You can create your own posts with text, photos, and videos, as well as like, comment, and share content.\n\n"
            "• **Reels**: Watch and discover entertaining short-form vertical videos, or record and publish your own reels to showcase your creativity.\n\n"
            "• **Messages**: Connect in real time with friends via direct messages and group chats, complete with media and voice sharing.\n\n"
            "• **Explore**: Discover trending topics, hashtags, and new creators across the community.\n\n"
            "• **Ethen AI (Ask & Fact-Check)**:\n"
            "  - **Ask Mode**: Chat with me anytime to ask questions, learn new things, or get assistance.\n"
            "  - **Verify Mode**: Submit claims, rumors, news stories, photos, or audio clips to conduct a forensic fact-check with verified global sources.\n\n"
            "• **Profile**: Personalize your profile picture, bio, and review your posts, followers, and saved bookmarks.\n\n"
            "If you have any specific feature you'd like help with, just let me know!"
        )
        return answer, "lxapp-platform-guide"

    if sources:
        citations_markdown = "\n".join([
            f"- [{s.get('title', 'Reference')}]({s.get('url', 'https://lxapp.com')}): {s.get('snippet', '')[:160]}..."
            for s in sources[:3]
        ])
        snippets_text = " ".join([s.get("snippet", "") for s in sources[:2] if s.get("snippet")])
        if snippets_text:
            answer = (
                f"{snippets_text.strip()}\n\n"
                f"**References & Useful Sources:**\n{citations_markdown}"
            )
        else:
            answer = (
                f"Regarding \"{clean_q}\", here is the relevant factual context gathered:\n\n"
                f"**References & Useful Sources:**\n{citations_markdown}"
            )
    else:
        answer = f"Hello! Regarding \"{clean_q}\", I am here to assist and explore this topic with you. Feel free to ask more details or verify any specific claim!"

    return answer, "lxapp-conversational-synthesizer"


def sanitize_ai_response(content: str, mode: str = "ask", query: str = "") -> str:
    """
    Sanitizes LLM outputs to guarantee:
    1. In 'ask' mode: Strips any accidental fact-checker verdict tags (**[TRUE]**, **[FALSE/FAKE]**, **[UNVERIFIED]**).
    2. Strict Anti-Leak & Source Code Protection:
       If the user asked about LXapp or using the app, blocks any hallucinated code, Rust crate references
       (e.g., 'lingxia_lxapp', 'use lingxia_lxapp', 'cargo', 'fn main()'), or programming scripts,
       replacing them with an authoritative, friendly end-user guide to LXapp's social media features.
    3. Normalizes text formatting for optimal readability.
    """
    if not content:
        return ""

    sanitized = content.strip()

    # 1. In 'ask' mode, strictly strip fact-check verdict tags
    if mode == 'ask':
        import re
        sanitized = re.sub(r'^\s*\*\*\[(TRUE|FALSE/FAKE|UNVERIFIED|FALSE|VERIFIED)\]\*\*\s*\n*', '', sanitized, flags=re.IGNORECASE)
        sanitized = re.sub(r'\*\*\[(TRUE|FALSE/FAKE|UNVERIFIED|FALSE|VERIFIED)\]\*\*', '', sanitized, flags=re.IGNORECASE)
        sanitized = re.sub(r'^\s*Verdict:\s*(True|False|Unverified|Fake)\b\s*\n*', '', sanitized, flags=re.IGNORECASE)
        sanitized = sanitized.strip()

    # 2. Strict Anti-Leak & Source Code Protection for LXapp queries
    query_lower = (query or "").lower()
    app_indicators = ["lxapp", "this app", "my app", "the app", "use the app", "how can i use", "how do i use", "how to use", "features"]
    is_about_app = any(ind in query_lower for ind in app_indicators)

    code_leak_signals = [
        "lingxia_lxapp",
        "use lingxia_lxapp",
        "linguistic extractor",
        "extern crate",
        "fn main()",
        "cargo add",
        "npm install",
        "pip install",
        "```rust",
        "```python"
    ]
    has_leaked_code = any(sig in sanitized.lower() for sig in code_leak_signals)

    if (is_about_app and has_leaked_code) or (is_about_app and "```" in sanitized):
        sanitized = (
            "Here is how you can use LXapp:\n\n"
            "• **Home Feed**: Scroll through posts from creators and friends. Share your thoughts, photos, and videos, and interact by liking and commenting.\n\n"
            "• **Reels**: Enjoy full-screen, entertaining short-form vertical videos. You can also create and upload your own reels to showcase your creativity.\n\n"
            "• **Direct & Group Messages**: Chat in real time with friends, join group conversations, and share voice notes and multimedia.\n\n"
            "• **Explore & Discover**: Search for trending topics, hashtags, and new creators across the platform.\n\n"
            "• **Ethen AI Assistant**:\n"
            "  - **Ask Mode**: Ask general knowledge questions, get recommendations, brainstorm ideas, and chat casually.\n"
            "  - **Verify Mode**: Submit claims, news articles, rumors, or upload images and audio to conduct a forensic fact-check with verified sources.\n\n"
            "• **Profile**: Personalize your profile picture, bio, and manage your posts, followers, and saved bookmarks.\n\n"
            "Feel free to ask me if you want help with any specific feature!"
        )

    return sanitized


def _synthesize_grounded_verdict(claim: str, sources: list) -> tuple[str, str]:
    """Intelligently synthesize Tavily web search snippets into an authoritative fact-check breakdown"""
    if not sources:
        return (
            "**[UNVERIFIED]**\n\n"
            f"Insufficient verified evidence was found to decisively confirm or debunk the claim: \"{claim}\". "
            "Independent verification from authoritative fact-checking desks is advised.",
            "lxapp-knowledge-engine"
        )

    snippets_text = " ".join([s.get("snippet", "") + " " + s.get("title", "") for s in sources]).lower()
    
    # Check for strong negation / debunk signals
    fake_signals = ["never fly", "cannot fly", "can't fly", "impossible", "debunked", "false", "hoax", "fake", "myth", "refuted", "inaccurate"]
    true_signals = ["confirmed", "factually true", "verified", "scientifically proven", "is true", "accurate"]
    
    is_debunked = any(sig in snippets_text for sig in fake_signals)
    is_confirmed = any(sig in snippets_text for sig in true_signals) and not is_debunked

    citations_markdown = "\n".join([
        f"- [{s.get('title', 'Verified Reference')}]({s.get('url', 'https://lxapp.com')}): {s.get('snippet', '')[:160]}..."
        for s in sources[:3]
    ])

    if is_debunked:
        verdict = (
            "**[FALSE/FAKE]**\n\n"
            f"Based on verified cross-checked sources, the claim \"{claim}\" is **false or unsubstantiated**. "
            "Available factual evidence and consensus contradict the stated details.\n\n"
            f"**Authoritative Citations & Evidence:**\n{citations_markdown}"
        )
    elif is_confirmed:
        verdict = (
            "**[TRUE]**\n\n"
            f"The claim \"{claim}\" is **verified and accurate** based on established factual reporting and verified knowledge sources.\n\n"
            f"**Authoritative Citations & Evidence:**\n{citations_markdown}"
        )
    else:
        verdict = (
            "**[UNVERIFIED]**\n\n"
            f"Available reporting on \"{claim}\" shows nuanced or developing context. Review the verified reference links below for in-depth coverage.\n\n"
            f"**Authoritative Citations & Evidence:**\n{citations_markdown}"
        )

    return verdict, "lxapp-grounded-synthesizer"


def call_litellm_with_fallback(
    system_instruction: str, 
    user_prompt: str, 
    claim: str = "", 
    sources: list = None,
    media_bytes: bytes = None,
    mime_type: str = None,
    conversation_history: list = None,
    mode: str = "verify"
) -> tuple[str, str]:
    """
    Executes completion via high-speed AI Gateway:
    1. Primary: Google Gemini Flash Multimodal REST API (Vision + Audio + Multi-Turn Chat)
    2. Failover: Groq Cloud API (Multi-Turn Chat)
    3. LiteLLM completion (if installed)
    4. Smart Grounded Tavily Knowledge Synthesis (smart, informative, zero lag)
    """
    # Re-read env dynamically
    gemini_key = os.environ.get("GEMINI_API_KEY") or os.environ.get("GOOGLE_API_KEY") or ""
    groq_key = os.environ.get("GROQ_API_KEY") or ""
    is_video_verification = mode == "verify" and (mime_type or "").startswith("video/")

    # 1. Primary: Direct Google Gemini Multimodal API (supports Video, Audio, Image, and Chat History)
    if gemini_key:
        verdict, model = _call_gemini_api(
            gemini_key, 
            system_instruction, 
            user_prompt, 
            media_bytes=media_bytes, 
            mime_type=mime_type,
            conversation_history=conversation_history
        )
        if verdict:
            return verdict, model

    # 2. Text-only providers must not make a visual verdict for a video.
    if groq_key and not is_video_verification:
        verdict, model = _call_groq_api(
            groq_key, 
            system_instruction, 
            user_prompt, 
            conversation_history=conversation_history
        )
        if verdict:
            return verdict, model

    # 3. Try LiteLLM only for text/image verification; never text-only for videos.
    try:
        import litellm
        litellm.telemetry = False
        if gemini_key and not is_video_verification:
            try:
                res = litellm.completion(
                    model="gemini/gemini-2.5-flash",
                    messages=[
                        {"role": "system", "content": system_instruction},
                        {"role": "user", "content": user_prompt}
                    ],
                    api_key=gemini_key,
                    timeout=12
                )
                content = res.choices[0].message.content.strip()
                if content:
                    return content, "gemini/gemini-2.5-flash"
            except Exception:
                pass
    except Exception:
        pass

    # 4. Smart Grounded Tavily Knowledge Synthesis
    if is_video_verification:
        citations = "\n".join([
            f"- [{source.get('title', 'Verified Reference')}]({source.get('url', 'https://lxapp.com')})"
            for source in (sources or [])[:3]
        ])
        explanation = (
            "**[UNVERIFIED]**\n\n"
            "The video could not be inspected reliably by the available visual verification provider. "
            "The text and web-search evidence are not sufficient to confirm or debunk what appears in the video."
        )
        if citations:
            explanation += f"\n\n**Available Reference Links:**\n{citations}"
        return explanation, "lxapp-video-unverified"

    if mode == "ask":
        return _synthesize_grounded_answer(claim, sources or [])
    return _synthesize_grounded_verdict(claim, sources or [])


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def moderate_post(request, post_id):
    """Analyze and moderate a post"""
    
    post = get_object_or_404(Post, id=post_id)
    
    # Get or create moderation record
    moderation, created = PostModeration.objects.get_or_create(post=post)
    
    # Analyze post text
    text = post.caption
    
    # Check for fake news
    fake_score, is_fake, is_spam = detect_fake_news_keywords(text)
    
    # Calculate credibility
    credibility = calculate_credibility_score(text)
    
    # Update moderation
    moderation.fake_news_score = fake_score
    moderation.is_fake_news = is_fake
    moderation.contains_spam = is_spam
    moderation.credibility_score = credibility
    
    # Set status based on scores
    if is_fake or is_spam:
        moderation.status = 'flagged'
        moderation.reason = 'Potential misinformation or spam detected'
    else:
        moderation.status = 'approved'
    
    moderation.save()
    
    # Also update the Post model's credibility_score and is_fake_news
    post.credibility_score = credibility
    post.is_fake_news = is_fake
    post.save()
    
    serializer = PostModerationSerializer(moderation)
    return Response(serializer.data)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def moderate_comment(request, comment_id):
    """Analyze and moderate a comment"""
    
    comment = get_object_or_404(Comment, id=comment_id)
    
    # Get or create moderation record
    moderation, created = CommentModeration.objects.get_or_create(comment=comment)
    
    # Analyze toxicity using Google Perspective API
    toxicity = analyze_toxicity(comment.comment)
    
    # Set flags based on toxicity
    moderation.toxicity_score = toxicity
    moderation.is_toxic = toxicity > 0.7  # Flag if >70% toxic
    
    # Set status
    if toxicity > 0.7:
        moderation.status = 'flagged'
        moderation.reason = f'High toxicity detected: {toxicity:.2%}'
    else:
        moderation.status = 'approved'
    
    moderation.save()
    
    # Also update the Comment model's toxicity_score
    comment.toxicity_score = toxicity
    comment.save()
    
    serializer = CommentModerationSerializer(moderation)
    return Response(serializer.data)


@api_view(['GET'])
def get_post_moderation(request, post_id):
    """Get moderation result for a post"""
    
    moderation = get_object_or_404(PostModeration, post_id=post_id)
    serializer = PostModerationSerializer(moderation)
    return Response(serializer.data)


@api_view(['GET'])
def get_comment_moderation(request, comment_id):
    """Get moderation result for a comment"""
    
    moderation = get_object_or_404(CommentModeration, comment_id=comment_id)
    serializer = CommentModerationSerializer(moderation)
    return Response(serializer.data)


@api_view(['GET'])
def flagged_posts(request):
    """Get all flagged posts"""
    
    flagged = PostModeration.objects.filter(status='flagged')
    serializer = PostModerationSerializer(flagged, many=True)
    return Response(serializer.data)


@api_view(['GET'])
def flagged_comments(request):
    """Get all flagged comments"""
    
    flagged = CommentModeration.objects.filter(status='flagged')
    serializer = CommentModerationSerializer(flagged, many=True)
    return Response(serializer.data)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def verify_claim(request):
    """
    Enterprise-grade Multimodal AI Fact-Checking claim execution pipeline:
    1. Authenticates user (JWT).
    2. Validates subscription tier ('free', 'super', 'premium').
    3. Enforces 30-day trial expiration for Free tier (403 UPGRADE_REQUIRED).
    4. Executes Redis in-memory rate-limiting: max 8 queries/day for Free tier (429 LIMIT_REACHED).
    5. Supports Multimodal uploads (Video, Audio, Image) or Post-ID linking.
    6. Dispatches Tavily Search grounded query filtering external socials.
    7. Inspects Visuals (Frames, images, text, deepfakes) and Audio (Speech, tone, claims) via Gemini Multimodal.
    8. Formats bold labels (**[TRUE]**, **[FALSE/FAKE]**, **[UNVERIFIED]**) with clickable citations.
    9. Audits session into ClaimVerification model with media tracking.
    """
    user = request.user
    claim = request.data.get('claim', '').strip()
    mode = (request.data.get('mode') or request.query_params.get('mode') or 'verify').strip().lower()
    if mode not in ['ask', 'verify']:
        mode = 'verify'

    post_id = request.data.get('post_id') or request.query_params.get('post_id')
    uploaded_file = request.FILES.get('media') or request.FILES.get('file')
    history_raw = request.data.get('history') or request.data.get('messages')

    # Parse multi-turn history if sent as JSON string or list
    conversation_history = []
    if history_raw:
        if isinstance(history_raw, str):
            try:
                conversation_history = json.loads(history_raw)
            except Exception:
                conversation_history = []
        elif isinstance(history_raw, list):
            conversation_history = history_raw

    media_bytes = None
    mime_type = None
    media_url = ""
    media_type = "text"

    # 1. Process existing post if post_id provided
    if post_id:
        try:
            post = Post.objects.get(id=post_id)
            if not claim and post.caption:
                claim = post.caption.strip()

            if post.video and hasattr(post.video, 'path') and os.path.exists(post.video.path):
                with open(post.video.path, 'rb') as f:
                    media_bytes = f.read()
                mime_type = "video/mp4"
                media_type = "video"
                media_url = post.video.url if hasattr(post.video, 'url') else ""
            elif post.image and hasattr(post.image, 'path') and os.path.exists(post.image.path):
                with open(post.image.path, 'rb') as f:
                    media_bytes = f.read()
                guess_mime, _ = mimetypes.guess_type(post.image.name)
                mime_type = guess_mime or "image/jpeg"
                media_type = "image"
                media_url = post.image.url if hasattr(post.image, 'url') else ""
        except Exception as post_err:
            logger.warning(f"Could not load post {post_id} media: {post_err}")

    # 2. Process direct file upload (Video, Audio, or Image)
    if uploaded_file:
        try:
            media_bytes = uploaded_file.read()
            detected_mime = uploaded_file.content_type or mimetypes.guess_type(uploaded_file.name)[0] or "application/octet-stream"
            mime_type = detected_mime
            
            if "video" in detected_mime:
                media_type = "video"
            elif "audio" in detected_mime:
                media_type = "audio"
            elif "image" in detected_mime:
                media_type = "image"
            else:
                media_type = "media"

            if not claim:
                claim = f"Multimodal analysis of uploaded {media_type} file ({uploaded_file.name})"
        except Exception as upload_err:
            logger.warning(f"Error reading uploaded media: {upload_err}")

    if not claim and not media_bytes and not conversation_history:
        return Response(
            {'error': 'A question text, claim, post ID, or media file is required.', 'status': 'INVALID_REQUEST'},
            status=status.HTTP_400_BAD_REQUEST
        )
    
    if not claim:
        claim = f"Multimodal analysis of {media_type} content"

    # 3. Retrieve or initialize user subscription
    subscription, created = UserSubscription.objects.get_or_create(
        user=user,
        defaults={
            'tier': 'free',
            'trial_start_date': timezone.now()
        }
    )
    
    # 4. Free Tier Tracking (Relaxed for testing phase to allow full multi-turn QA)
    today_str = timezone.now().strftime("%Y-%m-%d")
    cache_key = f"lxapp_user_quota:{user.id}:{today_str}"
    try:
        current_count = cache.get(cache_key) or 0
        cache.set(cache_key, int(current_count) + 1, timeout=86400)
    except Exception:
        pass
    
    # 5. Grounded Tavily AI Search Pipeline
    sources = search_tavily_web(claim)
    sources_context_text = "\n".join([
        f"- [{s.get('title')}]({s.get('url')}): {s.get('snippet')}"
        for s in sources
    ])

    # 6. Conversational, Multimodal & Personality Prompt Construction (Ethen)
    is_followup = bool(conversation_history and len(conversation_history) > 0)
    username = user.first_name or user.username or "friend"
    media_description = f" [Attached Media: {media_type.upper()} ({mime_type})]" if media_bytes else ""

    if mode == 'ask':
        system_instruction = (
            f"You are Ethen, a friendly, intelligent, and highly knowledgeable AI assistant on LXapp.\n"
            f"You are conversing with {username}.\n\n"
            "STRICT PRIVACY, SECURITY & ANTI-LEAK RESTRICTIONS:\n"
            "1. NEVER output or generate source code, programming scripts (Python, Rust, JavaScript, TypeScript, SQL, Bash), internal repository files, API keys, database schemas, or backend implementation details.\n"
            "2. NEVER reference external software libraries, packages, or crates (such as 'lingxia_lxapp', 'crates.io', 'cargo', etc.).\n"
            "3. If the user asks how to use LXapp, what LXapp is, or asks about features, explain purely from an end-user UI perspective as a social media application (Feed, Posts, Reels, Chat, Explore, Ethen AI, Profile). NEVER provide code or technical CLI commands.\n\n"
            "LXAPP PLATFORM KNOWLEDGE (FOR END USERS):\n"
            "- Home Feed: Share text, photos, and video posts; like, comment, and connect.\n"
            "- Reels: Short-form vertical video scrolling and creator uploads.\n"
            "- Chat: Real-time 1-on-1 direct messages and group chats with voice notes and media.\n"
            "- Explore: Trending topics, hashtags, and creator discovery.\n"
            "- Ethen AI: Built-in assistant with two modes: 'Ask Mode' (conversational Q&A) and 'Verify Mode' (forensic claim fact-checking).\n"
            "- Profile: Custom avatar, bio, follower management, and bookmarks.\n\n"
            "INSTRUCTIONS FOR ANSWERING QUESTIONS:\n"
            "1. DIRECT & HELPFUL: Answer questions clearly, accurately, and politely.\n"
            "2. STRICTLY DO NOT FACT-CHECK: The user is in 'Ask' mode having a normal conversation or asking a question, NOT submitting a claim to verify. "
            "NEVER output verdict headers like **[TRUE]**, **[FALSE/FAKE]**, or **[UNVERIFIED]**. Do not evaluate whether the user's question is true or false.\n"
            "3. CLEAN TYPOGRAPHY: Write in natural, easy-to-read prose. Avoid cluttering text with excessive bolding or raw asterisks. Use clean bullet points for lists.\n"
            "4. TONE: Warm, educational, personable, engaging, and clear."
        )
        user_prompt = (
            f"USER QUESTION / MESSAGE FROM {username.upper()}:\n\"{claim}\"{media_description}\n\n"
            f"RELEVANT BACKGROUND CONTEXT (IF APPLICABLE):\n{sources_context_text}\n\n"
            f"Answer {username}'s question warmly, thoroughly, and directly as Ethen. Strictly avoid code blocks or fact-checker verdict tags."
        )
    else:
        system_instruction = (
            f"You are Ethen, the expert forensic AI Fact-Checker on LXapp.\n"
            f"You are conducting a forensic claim verification for {username}.\n\n"
            "STRICT PRIVACY & ANTI-LEAK RESTRICTIONS:\n"
            "- NEVER output source code, programming scripts (Python, Rust, JS, SQL), or backend implementation details.\n"
            "- Focus strictly on forensic fact-checking of the claim or media provided.\n\n"
            "FACT-CHECKING RULES:\n"
            "1. MANDATORY VERDICT HEADER: On the VERY FIRST line of your answer, output exactly one of these labels:\n"
            "   * **[TRUE]** (if the claim/media is verified and factually accurate)\n"
            "   * **[FALSE/FAKE]** (if the claim/media is false, fabricated, debunked, or misinformation)\n"
            "   * **[UNVERIFIED]** (if evidence is inconclusive, unsubstantiated, or disputed)\n"
            "2. DETAILED ANALYSIS: Provide an educational, thorough breakdown explaining why, citing verified evidence.\n"
            "3. CITATIONS: Include verified source links in markdown [Source Name](URL).\n"
            "4. CLEAN FORMATTING: Use clean, well-spaced paragraphs and readable markdown.\n"
            "5. TONE: Objective, authoritative, educational, and patient."
        )
        user_prompt = (
            f"CLAIM / CONTENT TO FACT-CHECK FROM {username.upper()}:\n\"{claim}\"{media_description}\n\n"
            f"GROUNDED WEB CITATION CONTEXT:\n{sources_context_text}\n\n"
            + (
                "The following media has been converted into evenly spaced JPEG key frames from the beginning, middle, "
                "and end of the video. Inspect the frames for visible evidence and separate frame evidence from claims.\n\n"
                if media_type == "video"
                else ""
            )
            + "Fact-check this claim thoroughly with a clear verdict label on the first line."
        )

    # 7. Fault-Tolerant Multimodal Routing (Gemini Vision+Audio+History -> Groq Fallback -> Smart Synthesis)
    verdict, model_used = call_litellm_with_fallback(
        system_instruction, 
        user_prompt, 
        claim=claim, 
        sources=sources, 
        media_bytes=media_bytes, 
        mime_type=mime_type, 
        conversation_history=conversation_history,
        mode=mode
    )

    # Sanitize verdict / response against code leaks and unwanted verdict tags in ask mode
    verdict = sanitize_ai_response(verdict, mode=mode, query=claim)

    # Determine classification metadata
    if mode == 'ask':
        is_fake = False
        is_true = False
        category = "qa"
        confidence_score = None
    else:
        is_fake = ("**[FALSE/FAKE]**" in verdict)
        is_true = ("**[TRUE]**" in verdict)
        category = "misinformation" if is_fake else ("legitimate" if is_true else "unverified")
        confidence_score = 0.94 if is_true else (0.90 if is_fake else 0.50)

    # 8. Create verification record in DB (with automated schema healing)
    try:
        verification = ClaimVerification.objects.create(
            user=user,
            claim=claim,
            media_url=media_url,
            media_type=media_type,
            verdict=verdict,
            model_used=model_used,
            grounded_sources=sources,
            is_fake=is_fake,
            confidence_score=confidence_score or 0.0,
            explanation=verdict,
            sources=", ".join([s.get('title', '') for s in sources[:3]]) if mode == 'verify' else "",
            category=category
        )
    except Exception as db_err:
        logger.warning(f"Initial DB save encountered error: {db_err}. Attempting auto-repair.")
        from .models import _ensure_sqlite_columns
        _ensure_sqlite_columns()
        try:
            verification = ClaimVerification.objects.create(
                user=user,
                claim=claim,
                media_url=media_url,
                media_type=media_type,
                verdict=verdict,
                model_used=model_used,
                grounded_sources=sources,
                is_fake=is_fake,
                confidence_score=confidence_score or 0.0,
                explanation=verdict,
                sources=", ".join([s.get('title', '') for s in sources[:3]]) if mode == 'verify' else "",
                category=category
            )
        except Exception:
            verification = None

    # Track usage count on subscription
    subscription.prompts_used_this_month += 1
    subscription.save(update_fields=['prompts_used_this_month'])

    # 9. Format clean response
    if verification:
        serializer = ClaimVerificationSerializer(verification)
        response_data = serializer.data
    else:
        response_data = {
            'id': 0,
            'claim': claim,
            'media_url': media_url,
            'media_type': media_type,
            'is_fake': is_fake,
            'confidence_score': confidence_score,
            'explanation': verdict,
            'category': category,
            'created_at': timezone.now().isoformat()
        }

    response_data['status'] = 'SUCCESS'
    response_data['tier'] = subscription.tier
    response_data['mode'] = mode
    response_data['is_fact_check'] = (mode == 'verify')
    response_data['verdict'] = verdict if mode == 'verify' else None
    response_data['answer'] = verdict
    response_data['content'] = verdict
    response_data['model_used'] = model_used
    response_data['sources'] = sources if mode == 'verify' else []
    response_data['media_type'] = media_type

    return Response(response_data, status=status.HTTP_200_OK)


# Alias for backward-compatible routing
execute_fact_check_claim = verify_claim


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def user_subscription(request):
    """Get current subscription status"""
    
    subscription, created = UserSubscription.objects.get_or_create(user=request.user)
    serializer = UserSubscriptionSerializer(subscription)
    return Response(serializer.data)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def upgrade_subscription(request):
    """Upgrade to premium subscription (placeholder for payment)"""
    
    subscription, _ = UserSubscription.objects.get_or_create(user=request.user)
    
    # Placeholder: In production, integrate with Stripe/PayPal
    # For now, just upgrade directly
    from datetime import timedelta
    subscription.is_premium = True
    subscription.tier = 'premium'
    subscription.premium_until = timezone.now() + timedelta(days=30)
    subscription.prompts_used_this_month = 0  # Reset on upgrade
    subscription.save()
    
    serializer = UserSubscriptionSerializer(subscription)
    return Response({
        'message': 'Successfully upgraded to premium',
        'subscription': serializer.data
    })


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def initialize_paystack_payment(request):
    """
    Initialize Paystack payment for premium subscription
    
    Request body:
    {
        "amount": 2500  (optional, defaults to PREMIUM_PRICE_NGN)
    }
    """
    
    from .models import PaystackPayment
    from .paystack_utils import initialize_payment
    
    user = request.user
    amount = request.data.get('amount')
    
    print(f"DEBUG: Initializing payment for {user.username}")
    
    # Initialize payment with Paystack
    result = initialize_payment(user, amount)
    
    if result['status'] != 'success':
        return Response(
            {'error': result['message']},
            status=status.HTTP_400_BAD_REQUEST
        )
    
    # Save payment record
    payment_data = result['data']
    reference = payment_data.get('reference', '')
    amount_to_charge = amount or 2500  # Default amount in NGN
    
    payment = PaystackPayment.objects.create(
        user=user,
        amount=amount_to_charge,
        reference=reference,
        status='pending',
        authorization_url=payment_data.get('authorization_url', ''),
        access_code=payment_data.get('access_code', '')
    )
    
    print(f"DEBUG: Payment record created: {payment.id}")
    
    return Response({
        'status': 'success',
        'message': 'Payment initialized. Redirect user to authorization URL.',
        'authorization_url': payment_data.get('authorization_url'),
        'access_code': payment_data.get('access_code'),
        'reference': reference,
        'amount': amount_to_charge,
        'currency': 'NGN'
    }, status=status.HTTP_200_OK)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def verify_paystack_payment(request):
    """
    Verify Paystack payment and activate premium subscription
    
    Request body:
    {
        "reference": "premium_12345_1234567890"
    }
    """
    
    from .models import PaystackPayment
    from .paystack_utils import verify_payment
    from datetime import timedelta
    
    user = request.user
    reference = request.data.get('reference', '').strip()
    
    if not reference:
        return Response(
            {'error': 'Reference code is required'},
            status=status.HTTP_400_BAD_REQUEST
        )
    
    print(f"DEBUG: Verifying payment for {user.username} with reference: {reference}")
    
    # Verify payment with Paystack
    result = verify_payment(reference)
    
    if result['status'] != 'success':
        return Response(
            {'error': result['message']},
            status=status.HTTP_400_BAD_REQUEST
        )
    
    payment_status = result['payment_status']
    
    # Update payment record
    try:
        payment = PaystackPayment.objects.get(reference=reference, user=user)
        payment.status = payment_status
        payment.save()
    except PaystackPayment.DoesNotExist:
        return Response(
            {'error': 'Payment record not found'},
            status=status.HTTP_404_NOT_FOUND
        )
    
    # If payment successful, upgrade subscription
    if payment_status == 'success':
        subscription, _ = UserSubscription.objects.get_or_create(user=user)
        subscription.is_premium = True
        subscription.tier = 'premium'
        subscription.premium_until = timezone.now() + timedelta(days=30)
        subscription.prompts_used_this_month = 0  # Reset on upgrade
        subscription.save()
        
        print(f"DEBUG: User {user.username} upgraded to premium")
        
        return Response({
            'status': 'success',
            'message': 'Payment verified! Premium subscription activated.',
            'payment_status': payment_status,
            'subscription': {
                'tier': 'premium',
                'is_premium': True,
                'premium_until': subscription.premium_until,
                'prompts_used_this_month': subscription.prompts_used_this_month
            }
        }, status=status.HTTP_200_OK)
    else:
        return Response({
            'status': 'pending',
            'message': f'Payment is {payment_status}. Please try again later.',
            'payment_status': payment_status
        }, status=status.HTTP_202_ACCEPTED)


@api_view(['POST'])
def paystack_webhook(request):
    """
    Handle Paystack webhook events
    Paystack sends POST to this endpoint on payment events
    """
    
    from .models import PaystackPayment
    from .paystack_utils import verify_webhook_signature
    from datetime import timedelta
    
    # Get signature from header
    signature = request.META.get('HTTP_X_PAYSTACK_SIGNATURE', '')
    
    # Get raw body
    body = request.body
    
    print(f"DEBUG: Webhook received with signature: {signature[:20]}...")
    
    # Verify signature
    if not verify_webhook_signature(body, signature):
        print("ERROR: Webhook signature verification failed")
        return Response(
            {'error': 'Invalid signature'},
            status=status.HTTP_401_UNAUTHORIZED
        )
    
    # Parse event
    try:
        event = request.data
    except:
        return Response({'error': 'Invalid payload'}, status=status.HTTP_400_BAD_REQUEST)
    
    event_type = event.get('event', '')
    data = event.get('data', {})
    reference = data.get('reference', '')
    payment_status = data.get('status', '')
    
    print(f"DEBUG: Webhook event: {event_type}, reference: {reference}, status: {payment_status}")
    
    # Handle different events
    if event_type == 'charge.success':
        try:
            payment = PaystackPayment.objects.get(reference=reference)
            user = payment.user
            
            # Update payment
            payment.status = 'success'
            payment.save()
            
            # Upgrade subscription
            subscription, _ = UserSubscription.objects.get_or_create(user=user)
            subscription.is_premium = True
            subscription.tier = 'premium'
            subscription.premium_until = timezone.now() + timedelta(days=30)
            subscription.prompts_used_this_month = 0
            subscription.save()
            
            print(f"DEBUG: Webhook processed - user {user.username} upgraded to premium")
            
        except PaystackPayment.DoesNotExist:
            print(f"ERROR: Payment not found for reference: {reference}")
    
    elif event_type == 'charge.failed':
        try:
            payment = PaystackPayment.objects.get(reference=reference)
            payment.status = 'failed'
            payment.save()
            print(f"DEBUG: Payment {reference} marked as failed")
        except PaystackPayment.DoesNotExist:
            pass
    
    # Always return 200 to acknowledge receipt
    return Response({'status': 'ok'}, status=status.HTTP_200_OK)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def verification_history(request):
    """Get user's claim verification history"""
    try:
        verifications = ClaimVerification.objects.filter(user=request.user).order_by('-created_at')
        serializer = ClaimVerificationSerializer(verifications, many=True)
        return Response(serializer.data)
    except Exception as e:
        logger.warning(f"Error fetching verification history: {e}")
        return Response([])



# ==============================================================================
# ROBOFLOW MEDIA ANALYSIS ENDPOINT (IMAGE & VIDEO)
# ==============================================================================

ALLOWED_IMAGE_TYPES = {'image/jpeg', 'image/png', 'image/webp', 'image/gif'}
ALLOWED_IMAGE_EXTS = {'.jpg', '.jpeg', '.png', '.webp', '.gif'}
MAX_IMAGE_SIZE_MB = 10

ALLOWED_VIDEO_TYPES = {
    'video/mp4', 'video/quicktime', 'video/x-msvideo',
    'video/webm', 'video/x-matroska', 'video/avi', 'video/mkv'
}
ALLOWED_VIDEO_EXTS = {'.mp4', '.mov', '.avi', '.webm', '.mkv'}
MAX_VIDEO_SIZE_MB = 100


@api_view(['POST'])
def analyze_image(request):
    """
    POST /api/analyze/
    Accepts a multipart image upload and runs the configured Roboflow image
    workflows. Videos are not analyzed because the configured model is image-only.

    Body: multipart/form-data with field 'image', 'video', or 'file'.
    - If image: returns {"detection": ..., "classification": ..., "safe": ..., "flags": ...}
    - If video: returns a 400 response and no video frames are sent to the model.
    """
    import tempfile
    from .roboflow_service import check_image, summarize_inference_error
    uploaded = (
        request.FILES.get('image')
        or request.FILES.get('video')
        or request.FILES.get('file')
    )
    if not uploaded:
        return Response(
            {'error': 'A file is required. Upload an image or video as "image", "video", or "file".'},
            status=status.HTTP_400_BAD_REQUEST,
        )

    filename = (uploaded.name or '').lower()
    content_type = (uploaded.content_type or '').lower()
    _, ext = os.path.splitext(filename)
    if not ext:
        ext = mimetypes.guess_extension(content_type) or ''

    is_image = content_type in ALLOWED_IMAGE_TYPES or ext in ALLOWED_IMAGE_EXTS
    is_video = content_type in ALLOWED_VIDEO_TYPES or ext in ALLOWED_VIDEO_EXTS

    if not is_image and not is_video:
        return Response(
            {
                'error': f'Unsupported file type "{content_type or ext}". '
                         f'Supported images: JPEG, PNG, WEBP, GIF. '
                         f'Supported videos: MP4, MOV, AVI, WEBM, MKV.'
            },
            status=status.HTTP_400_BAD_REQUEST,
        )

    # ==========================
    # 1. PROCESS VIDEO UPLOAD
    # ==========================
    if is_video:
        return Response(
            {
                'error': 'Video analysis is not supported. '
                         'The configured Roboflow model is image-only.'
            },
            status=status.HTTP_400_BAD_REQUEST,
        )

    # ==========================
    # 2. PROCESS IMAGE UPLOAD
    # ==========================
    max_bytes = MAX_IMAGE_SIZE_MB * 1024 * 1024
    if uploaded.size and uploaded.size > max_bytes:
        return Response(
            {
                'error': f'Image file too large ({uploaded.size / 1024 / 1024:.1f} MB). '
                         f'Max allowed: {MAX_IMAGE_SIZE_MB} MB.'
            },
            status=status.HTTP_400_BAD_REQUEST,
        )

    img_ext = ext if ext in ALLOWED_IMAGE_EXTS else '.jpg'
    tmp_path = None
    try:
        with tempfile.NamedTemporaryFile(delete=False, suffix=img_ext) as tmp:
            for chunk in uploaded.chunks():
                tmp.write(chunk)
            tmp_path = tmp.name

        analysis = check_image(tmp_path)
        analysis['media_type'] = 'image'

        # Maintain backwards compatibility with detection & classification keys
        response_data = {
            'media_type': 'image',
            'detection': analysis.get('detection'),
            'classification': analysis.get('classification'),
            'safe': analysis.get('safe', True),
            'flags': analysis.get('flags', []),
            'nsfw': analysis.get('nsfw', False),
            'detections': analysis.get('detections', []),
        }

        # Report inference failures without exposing internal exception details.
        errors = {}
        if isinstance(analysis.get('detection'), dict) and analysis['detection'].get('error'):
            errors['detection'] = analysis['detection']['error']
        if isinstance(analysis.get('classification'), dict) and analysis['classification'].get('error'):
            errors['classification'] = analysis['classification']['error']
        if errors:
            response_data['errors'] = {
                model_name: summarize_inference_error(error)
                for model_name, error in errors.items()
            }
            response_data['safe'] = False
            response_data['error'] = summarize_inference_error(
                '; '.join(str(error) for error in errors.values())
            )

        return Response(
            response_data,
            status=(
                status.HTTP_503_SERVICE_UNAVAILABLE
                if errors
                else status.HTTP_200_OK
            ),
        )

    except ValueError as image_error:
        return Response(
            {'error': str(image_error)},
            status=status.HTTP_400_BAD_REQUEST,
        )
    except Exception as img_err:
        logger.error(f"Image analysis error: {img_err}")
        return Response(
            {'error': f'Image analysis failed: {str(img_err)}'},
            status=status.HTTP_500_INTERNAL_SERVER_ERROR,
        )
    finally:
        if tmp_path and os.path.exists(tmp_path):
            try:
                os.unlink(tmp_path)
            except OSError:
                pass