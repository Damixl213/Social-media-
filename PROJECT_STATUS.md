# Social Media Backend - PROJECT STATUS

**Last Updated:** 2026-05-29
**Status:** Phase 2-3 In Progress

---

## 📊 QUICK OVERVIEW

```
Project: Intelligent Social Networking Backend
Built With: Django + Django REST Framework + JWT Auth
Database: SQLite (Development)
Current Phase: Phase 2-3 (Features + AI Moderation)
```

---

## ✅ COMPLETED FEATURES

### **Phase 1: CORE (100% COMPLETE)**
- ✅ User registration & JWT authentication
- ✅ Profile system with interests
- ✅ Follow/unfollow system
- ✅ Post creation (image/video/text)
- ✅ Hashtag extraction from captions
- ✅ Like/unlike posts
- ✅ Repost system
- ✅ Comment system (with replies support)
- ✅ Basic feed (chronological)

### **Phase 2: ENGAGEMENT & DISCOVERY (90% COMPLETE)**

#### Search System ✅
- ✅ `/api/posts/search/` - Combined search (posts, users, hashtags)
- ✅ `/api/posts/search/posts/` - Search posts by caption
- ✅ `/api/posts/search/users/` - Search users by username/email
- ✅ `/api/posts/search/hashtags/` - Search hashtags by name

#### Personalized Feed Algorithm ✅
- ✅ `/api/posts/feed/` - Smart feed with ranking
  - 50% weight: Posts from followed users
  - 30% weight: Posts matching user interests
  - 15% weight: Posts with hashtags
  - 5% weight: Engagement boost

#### Reels System ✅
- ✅ `/api/posts/reels-feed/` - Trending reels feed
  - Filters: post_type='reel' with video
  - Sorted by engagement + recency

#### Notification System ✅
- ✅ `Notification` model (tracks likes, comments, follows, reposts)
- ✅ `NotificationSettings` model (user preferences)
- ✅ `/api/users/notifications/` - List notifications
- ✅ `/api/users/notifications/unread-count/` - Get unread count
- ✅ `/api/users/notifications/<id>/read/` - Mark as read
- ✅ `/api/users/notifications/read-all/` - Mark all as read
- ✅ `/api/users/notifications/<id>/delete/` - Delete notification
- ✅ `/api/users/notification-settings/` - Manage preferences
- ✅ Notification triggers on: like, comment, follow, repost

#### Messaging System ✅
- ✅ `DirectMessage` model (1-on-1 chats)
- ✅ `Message` model (messages in direct chats)
- ✅ `GroupChat` model (group conversations)
- ✅ `GroupMessage` model (messages in groups)
- ✅ `/api/messages/direct-chats/` - List/create direct chats
- ✅ `/api/messages/direct-chats/<id>/` - Send/receive DM
- ✅ `/api/messages/group-chats/` - List/create groups
- ✅ `/api/messages/group-chats/<id>/messages/` - Group messaging
- ✅ `/api/messages/group-chats/<id>/add-member/` - Add member
- ✅ `/api/messages/group-chats/<id>/remove-member/` - Remove member

### **Phase 3: AI MODERATION (85% COMPLETE)**

#### Models Created ✅
- ✅ `PostModeration` - Stores post analysis results
- ✅ `CommentModeration` - Stores comment analysis results

#### AI Features Implemented ✅
- ✅ Toxicity detection (keyword-based + extensible)
- ✅ **Obfuscation Detection** (Base64, ROT13, character replacements, spacing tricks)
- ✅ **Google Fact Check API integration** (real fake news verification)
- ✅ Credibility scoring algorithm (with obfuscation penalty)
- ✅ Spam detection
- ✅ **Local AI (no external calls needed for obfuscation)**
- ✅ Comment toxicity synced to Django admin

#### Moderation Endpoints ✅
- ✅ `/api/moderation/moderate/post/<id>/` - Analyze post (detects encoded fake news)
- ✅ `/api/moderation/moderate/comment/<id>/` - Analyze comment (toxicity + obfuscation)
- ✅ `/api/moderation/post/<id>/` - Get post moderation result
- ✅ `/api/moderation/comment/<id>/` - Get comment moderation result
- ✅ `/api/moderation/flagged-posts/` - List flagged posts
- ✅ `/api/moderation/flagged-comments/` - List flagged comments

#### Detection Capabilities ✅
- ✅ Base64 encoded fake news
- ✅ ROT13 obfuscated text
- ✅ Character replacements (@ = a, 1 = i, 3 = e, etc)
- ✅ Excessive spacing obfuscation
- ✅ Fact-checked claims via Google API
- ✅ Spam content
- ✅ Toxic language

---

### **Phase 3.5: AI FACT-CHECK BOT (100% COMPLETE) 🎉**

#### New Models ✅
- ✅ `UserSubscription` - Tracks user tier (free/premium) & monthly quota
- ✅ `ClaimVerification` - Stores all user queries & AI responses

#### Fact-Check Bot Features ✅
- ✅ **Grok-like claim verification** - Detailed explanations with sources
- ✅ **BERT AI Classification** - Categorizes into 5 claim types
- ✅ **Freemium Model** - 5 free queries/month, unlimited for premium
- ✅ **Monthly Quota Tracking** - Auto-resets every 30 days
- ✅ **Detailed Explanations** - Why claims are fake/true/unverified
- ✅ **Smart Sources** - Suggests relevant fact-checking sources
- ✅ **Premium Upgrade** - Easy upgrade path for unlimited access
- ✅ **Query History** - Users can view all their verifications

#### Bot Endpoints ✅
- ✅ `POST /api/moderation/verify-claim/` - Main fact-check bot endpoint
- ✅ `GET /api/moderation/subscription/` - Check subscription status
- ✅ `POST /api/moderation/subscription/upgrade/` - Upgrade to premium
- ✅ `GET /api/moderation/verifications/` - View verification history

#### Classification Categories ✅
- ✅ `misinformation` - Deliberately false claims
- ✅ `conspiracy` - Conspiracy theories
- ✅ `unverified` - Insufficient evidence
- ✅ `legitimate` - Accurate information
- ✅ `partially_true` - Mix of true/false elements

---

## 🏗️ CURRENT ARCHITECTURE

### **Apps Structure**
```
backend/
├── users/              # User profiles, follow system, notifications
├── posts/              # Posts, hashtags, feed, search
├── comments/           # Comments, replies
├── chat/               # Direct messages, group chats
├── ai_moderation/      # AI analysis, moderation
├── core/               # Django settings, URLs
└── db.sqlite3          # Database
```

### **Key Models**
```
User (Django default)
├── Profile (interests, followers, profile_pic)
├── Notification (likes, comments, follows, reposts)
├── NotificationSettings
├── Post (caption, image, video, hashtags, interests, likes, reposts)
├── Hashtag (auto-extracted)
├── Comment (text, replies, toxicity_score)
├── DirectMessage (1-on-1 chat)
├── Message (in direct chats)
├── GroupChat (group conversations)
├── GroupMessage (messages in groups)
├── PostModeration (fake_news_score, credibility_score, flags)
└── CommentModeration (toxicity_score, flags)
```

---

## 🔌 API ENDPOINTS SUMMARY

### **Users & Auth**
- `POST /api/users/register/` - Register user
- `POST /api/token/` - Login (JWT)
- `POST /api/token/refresh/` - Refresh token
- `POST /api/users/follow/<user_id>/` - Follow user
- `GET /api/users/notifications/` - List notifications
- `GET /api/users/notifications/unread-count/` - Unread count
- `POST /api/users/notification-settings/` - Manage settings

### **Posts & Discovery**
- `GET /api/posts/` - All posts
- `POST /api/posts/create/` - Create post
- `GET /api/posts/feed/` - Personalized feed
- `GET /api/posts/reels-feed/` - Trending reels
- `POST /api/posts/like/<post_id>/` - Like post
- `POST /api/posts/repost/<post_id>/` - Repost
- `DELETE /api/posts/delete/<post_id>/` - Delete post
- `GET /api/posts/search/?q=query` - Combined search
- `GET /api/posts/search/posts/?q=query` - Search posts
- `GET /api/posts/search/users/?q=query` - Search users
- `GET /api/posts/search/hashtags/?q=query` - Search hashtags

### **Comments**
- `GET /api/comments/` - All comments
- `POST /api/comments/` - Create comment

### **Messaging**
- `GET /api/messages/direct-chats/` - List DMs
- `POST /api/messages/direct-chats/` - Start new DM
- `POST /api/messages/direct-chats/<id>/` - Send message
- `GET /api/messages/group-chats/` - List groups
- `POST /api/messages/group-chats/` - Create group
- `POST /api/messages/group-chats/<id>/messages/` - Send to group
- `POST /api/messages/group-chats/<id>/add-member/` - Add member
- `POST /api/messages/group-chats/<id>/remove-member/` - Remove member

### **AI Moderation (PHASE 3.5 - NEW!)**
- ✅ `POST /api/moderation/verify-claim/` - **Grok-like fact-check bot**
- ✅ `GET /api/moderation/subscription/` - Check free/premium status
- ✅ `POST /api/moderation/subscription/upgrade/` - Upgrade to premium
- ✅ `GET /api/moderation/verifications/` - View verification history
- ✅ `UserSubscription` model (tracks tier, monthly quota)
- ✅ `ClaimVerification` model (stores queries & responses)
- ✅ Freemium model: 5 free queries/month, unlimited for premium
- ✅ BERT AI classification (misinformation/conspiracy/unverified/legitimate/partially_true)
- ✅ Detailed explanations with sources per category
- ✅ Monthly quota tracking & enforcement

---

## 🛠️ TECHNOLOGY STACK

| Component | Technology |
|-----------|-----------|
| Backend | Django 6.0 |
| API | Django REST Framework |
| Auth | JWT (djangorestframework-simplejwt) |
| Database | SQLite (dev) |
| AI/ML | Google Perspective API, Custom algorithms |
| File Storage | Local (media/) |
| Testing | Thunder Client (manual) |

---

## 📋 TODO - UPCOMING FEATURES

### **Phase 2.5: Chat Advanced (NOT STARTED)**
- [ ] Voice messages (record & upload)
- [ ] Polls in chats
- [ ] Voice calls (WebRTC)
- [ ] Video calls
- [ ] Message reactions (emojis)

### **Phase 3: AI Enhancements (IN PROGRESS)**
- [ ] Google Fact Check API integration (fake news verification)
- [ ] Advanced NLP analysis
- [ ] Video content analysis (Google Vision API)
- [ ] Sentiment analysis
- [ ] Automated content flagging

### **Phase 4: Real-time System (NOT STARTED)**
- [ ] WebSocket support
- [ ] Live notifications
- [ ] Real-time chat
- [ ] Typing indicators
- [ ] Presence tracking

### **Phase 5: Monetization (NOT STARTED)**
- [ ] Creator monetization
- [ ] Ads system
- [ ] Analytics dashboard
- [ ] Admin moderation panel

---

## ⚙️ SETUP INSTRUCTIONS

### **Installation**
```bash
# Clone repo
cd social_media/backend

# Install dependencies
pip install -r requirements.txt

# Create .env file
GOOGLE_API_KEY=your_api_key_here

# Run migrations
python manage.py makemigrations
python manage.py migrate

# Create superuser
python manage.py createsuperuser

# Run server
python manage.py runserver
```

### **Access Points**
- API: `http://127.0.0.1:8000/api/`
- Admin: `http://127.0.0.1:8000/admin/`

---

## 🐛 KNOWN ISSUES & FIXES

### ✅ Fixed Issues
- Auto-follow bug (cleared via Django shell)
- Feed algorithm queryset union issue (simplified)
- Reels trending calculation (removed complex annotations)

### 📝 Current Issues
- None known

---

## 📊 DATABASE STATS

```
Users: Multiple (test accounts)
Posts: Various
Comments: Multiple
Followers: 0 (cleaned)
Notifications: Generated on interaction
Direct Chats: Multiple
Group Chats: Can be created
Moderation Records: On-demand analysis
```

---

## 🚀 NEXT IMMEDIATE STEPS

1. ✅ Register AI Moderation app - DONE
2. ✅ Create migrations - DONE
3. ✅ Apply migrations - DONE
4. ⏳ **TEST MODERATION ENDPOINTS** - IN PROGRESS
5. ⏳ Add Google Fact Check API
6. ⏳ Build frontend/UI
7. ⏳ Deploy to production

---

## 📝 NOTES FOR FUTURE AI

- **Project Goal**: Build complete social media backend similar to Instagram/TikTok/X
- **Current Focus**: Phase 2-3 features (search, feed, chat, AI moderation)
- **Architecture Pattern**: Data-first design (collect data → apply AI)
- **API Pattern**: RESTful with JWT auth, pagination support
- **Testing Method**: Thunder Client for manual API testing
- **Key Decision**: Using Google APIs (free tier) instead of expensive commercial solutions

---

## 👨‍💼 DEVELOPER NOTES

- All auth endpoints require Bearer token (except register, login)
- Notifications are auto-created on social interactions
- Search has minimum query length (1-2 chars)
- Feed algorithm prioritizes followed users, then interests
- Moderation uses keyword-based + API-based detection
- Database is SQLite (suitable for development phase)

---

**Document Status:** Active (Being Updated)
**Last Worked On:** 2026-05-29
**Next Review:** After Phase 3 completion
