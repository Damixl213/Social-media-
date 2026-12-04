"""Map simple, ASCII hashtags to the exact interest labels stored at registration."""

import re


HASHTAG_TO_INTEREST = {
    "ai": "🤖 AI & Tech",
    "tech": "🤖 AI & Tech",
    "technology": "🤖 AI & Tech",
    "comedy": "😂 Comedy & Memes",
    "memes": "😂 Comedy & Memes",
    "gaming": "🎮 Gaming & Esports",
    "esports": "🎮 Gaming & Esports",
    "music": "🎵 Music & Audio",
    "audio": "🎵 Music & Audio",
    "news": "📰 World News",
    "worldnews": "📰 World News",
    "art": "🎨 Art & Design",
    "design": "🎨 Art & Design",
    "fitness": "💪 Fitness & Health",
    "health": "💪 Fitness & Health",
    "crypto": "⚡ Crypto & Web3",
    "web3": "⚡ Crypto & Web3",
    "science": "🔬 Science & Nature",
    "nature": "🔬 Science & Nature",
    "lifestyle": "✨ Lifestyle & Fashion",
    "fashion": "✨ Lifestyle & Fashion",
    "movies": "🎬 Movies & Cinema",
    "cinema": "🎬 Movies & Cinema",
    "food": "🍕 Food & Cooking",
    "cooking": "🍕 Food & Cooking",
}

_HASHTAG_PATTERN = re.compile(r"#(\w+)")


def extract_hashtags(text):
    """Return hashtag names, without '#', using the same syntax as post creation."""
    return _HASHTAG_PATTERN.findall(text or "")


def get_interest_names_for_hashtags(hashtags):
    """Resolve hashtag aliases case-insensitively to registration interest names."""
    return {
        HASHTAG_TO_INTEREST[hashtag.casefold()]
        for hashtag in hashtags
        if hashtag.casefold() in HASHTAG_TO_INTEREST
    }
