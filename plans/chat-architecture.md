# Hira Chat - WhatsApp-like Architecture

## Overview

A privacy-focused, offline-first messaging application similar to WhatsApp, using NATS for real-time messaging, PostgreSQL only for user registration, and SQLite for local message storage with end-to-end encryption.

## Core Principles

1. **Offline-First**: All messages stored locally on device
2. **Privacy**: E2E encryption, server stores messages temporarily
3. **Minimal Server Footprint**: PostgreSQL only for auth/registration
4. **Real-time**: NATS for instant message delivery
5. **Push Notifications**: Expo for offline message alerts

---

## System Architecture

```mermaid
flowchart TB
    subgraph Mobile App
        UI[React Native UI]
        LocalDB[(SQLite Local DB)]
        E2EE[E2E Encryption Layer]
        Sync[Sync Manager]
    end

    subgraph Server Infrastructure
        API[Hono API Server]
        Auth[Better Auth]
        PG[(PostgreSQL - Auth Only)]
        NATS[NATS JetStream]
        Media[Media Storage - S3/R2]
        Push[Expo Push Service]
    end

    UI --> E2EE
    E2EE --> LocalDB
    E2EE --> Sync
    Sync --> API
    Sync --> NATS
    
    API --> Auth
    Auth --> PG
    API --> Media
    API --> Push
    
    NATS --> Sync
```

---

## Component Architecture

### 1. PostgreSQL Schema - Auth Only

```mermaid
erDiagram
    USER {
        text id PK
        text phone UK "Phone number with country code"
        text name
        text profile_image
        timestamp created_at
        timestamp last_seen
        text public_key "E2E encryption public key"
    }
    
    SESSION {
        text id PK
        text user_id FK
        text token UK
        timestamp expires_at
    }
    
    DEVICE {
        text id PK
        text user_id FK
        text push_token "Expo push token"
        text device_key "Device-specific key"
        boolean active
    }
    
    USER ||--o{ SESSION : has
    USER ||--o{ DEVICE : has
```

### 2. NATS JetStream Architecture

```mermaid
flowchart LR
    subgraph Publishers
        A[User A Device]
        B[User B Device]
    end
    
    subgraph NATS JetStream
        UA[user.A.inbox]
        UB[user.B.inbox]
        GA[group.123.inbox]
        DL[Dead Letter Queue]
    end
    
    subgraph Consumers
        CA[User A Consumer]
        CB[User B Consumer]
        CG[Group Consumer]
    end
    
    A --> UA
    B --> UB
    A --> UB
    B --> UA
    
    UA --> CA
    UB --> CB
    GA --> CG
```

**NATS Subjects Design:**
- `user.{userId}.inbox` - Personal inbox for 1-on-1 messages
- `group.{groupId}.inbox` - Group chat inbox
- `user.{userId}.ack` - Delivery/read receipts
- `user.{userId}.presence` - Online/offline status

**JetStream Configuration:**
- Retention: Interest-based + 30 days max
- Max messages per stream: 10,000
- Acknowledgment required for delivery confirmation
- Durable consumers for each user device

### 3. SQLite Local Schema - Mobile Device

```mermaid
erDiagram
    MESSAGES {
        text id PK
        text conversation_id FK
        text sender_id
        text content_encrypted
        text media_url
        text media_type
        integer status "0=sending, 1=sent, 2=delivered, 3=read"
        timestamp created_at
        timestamp delivered_at
        timestamp read_at
    }
    
    CONVERSATIONS {
        text id PK
        text type "direct or group"
        text name "Group name or contact name"
        text last_message_id FK
        timestamp last_message_at
        integer unread_count
    }
    
    CONVERSATION_PARTICIPANTS {
        text conversation_id FK
        text user_id
        text user_name
        text user_phone
    }
    
    KEYS {
        text id PK
        text user_id
        text public_key
        text private_key_encrypted
        text key_type "identity or signed_prekey or one_time"
        timestamp created_at
    }
    
    MEDIA {
        text id PK
        text message_id FK
        text local_path
        text remote_url
        text mime_type
        integer size
        integer download_status
    }
    
    CONVERSATIONS ||--o{ MESSAGES : contains
    CONVERSATIONS ||--o{ CONVERSATION_PARTICIPANTS : has
    MESSAGES ||--o| MEDIA : has
```

---

## E2E Encryption Strategy

Using **Signal Protocol** implementation for forward secrecy and deniability.

### Key Types

| Key Type | Purpose | Rotation |
|----------|---------|----------|
| Identity Key Pair | Long-term identity | Never |
| Signed Pre-Key | Medium-term key exchange | Monthly |
| One-Time Pre-Keys | Single-use key exchange | As needed |
| Session Keys | Message encryption | Per conversation |

### Key Exchange Flow

```mermaid
sequenceDiagram
    participant A as User A
    participant Server
    participant B as User B
    
    A->>Server: Request B's pre-key bundle
    Server->>A: Return bundle with identity, signed pre-key, one-time pre-key
    A->>A: Generate shared secret using X3DH
    A->>B: Send initial message with pre-key identifier
    B->>B: Derive same shared secret
    B->>A: Send acknowledgment
    Note over A,B: Secure channel established
```

### Message Encryption Flow

```mermaid
sequenceDiagram
    participant Sender
    participant LocalDB
    participant NATS
    participant Receiver
    
    Sender->>LocalDB: Get session keys for receiver
    LocalDB->>Sender: Return keys
    Sender->>Sender: Encrypt message with Double Ratchet
    Sender->>LocalDB: Store encrypted message
    Sender->>NATS: Publish encrypted message
    NATS->>Receiver: Deliver message
    Receiver->>Receiver: Decrypt with Double Ratchet
    Receiver->>LocalDB: Store decrypted message
    Receiver->>NATS: Send delivery receipt
    NATS->>Sender: Delivery receipt
    Sender->>LocalDB: Update message status
```

---

## Offline-First Sync Strategy

### Sync Protocol

```mermaid
stateDiagram-v2
    [*] --> Offline
    Offline --> Connecting: Network Available
    Connecting --> Online: Connected
    Connecting --> Offline: Connection Failed
    Online --> Syncing: New Messages
    Syncing --> Online: Sync Complete
    Online --> Offline: Network Lost
    
    state Syncing {
        [*] --> FetchMissing
        FetchMissing --> SendPending
        SendPending --> UpdateStatus
        UpdateStatus --> [*]
    }
```

### Message Queue Management

1. **Outgoing Messages**:
   - Store locally with status `sending`
   - Add to outbound queue
   - Retry with exponential backoff
   - Update status on acknowledgment

2. **Incoming Messages**:
   - NATS JetStream holds messages until delivered
   - Pull-based sync when app opens
   - Push notification triggers sync
   - Acknowledge after local storage

### Conflict Resolution

- **Last-Write-Wins** for message status
- **Vector Clocks** for conversation ordering
- **CRDT** for read receipts across devices

---

## Media Handling

### Upload Flow

```mermaid
sequenceDiagram
    participant App
    participant LocalFS
    participant Server
    participant S3
    participant NATS
    
    App->>LocalFS: Save media locally
    App->>App: Generate thumbnail
    App->>Server: Request upload URL
    Server->>S3: Generate presigned URL
    S3->>Server: Return URL
    Server->>App: Return upload URL
    App->>S3: Upload encrypted media
    App->>Server: Confirm upload
    Server->>NATS: Send message with media reference
    Server->>S3: Schedule deletion after 30 days
```

### Media Storage Strategy

| Phase | Storage | Duration |
|-------|---------|----------|
| Upload | S3/R2 encrypted | 30 days |
| Delivered | Deleted from server | Immediate |
| Local | Device SQLite + FileSystem | Indefinite |

### Encryption for Media

- Generate random AES-256 key per media file
- Encrypt media before upload
- Include encrypted key in message envelope
- Recipient decrypts with session key

---

## Push Notification Flow

```mermaid
sequenceDiagram
    participant Sender
    participant NATS
    participant Server
    participant Expo
    participant APNS_FCM
    participant Receiver
    
    Sender->>NATS: Send message
    NATS->>Server: Message undelivered after 5s
    Server->>Server: Check user devices
    Server->>Expo: Send push notification
    Expo->>APNS_FCM: Route to platform
    APNS_FCM->>Receiver: Display notification
    Receiver->>Receiver: User taps notification
    Receiver->>NATS: Connect and sync messages
    NATS->>Receiver: Deliver all pending messages
```

### Notification Types

| Type | Trigger | Content |
|------|---------|---------|
| New Message | Message in inbox | Sender name, preview |
| Group Message | Message in group | Group name, sender, preview |
| Missed Call | Call ended | Caller name |
| Delivery Receipt | Message delivered | None - silent |

---

## User Registration Flow

```mermaid
sequenceDiagram
    participant App
    participant Server
    participant PostgreSQL
    participant NATS
    
    App->>App: Enter phone number
    App->>Server: Request verification
    Server->>Server: Generate OTP
    Server->>App: Send OTP via SMS
    App->>Server: Submit OTP
    Server->>Server: Verify OTP
    Server->>PostgreSQL: Create user record
    Server->>PostgreSQL: Store public key bundle
    Server->>NATS: Create user inbox stream
    Server->>App: Return session token
    App->>App: Store session locally
```

---

## Implementation Phases

### Phase 1: Foundation
- [ ] Set up NATS JetStream server
- [ ] Create SQLite database schema for mobile
- [ ] Implement basic message send/receive
- [ ] Set up Expo push notifications

### Phase 2: Core Messaging
- [ ] Implement 1-on-1 chat
- [ ] Message status tracking
- [ ] Offline queue management
- [ ] Basic media support - images

### Phase 3: Security
- [ ] Implement Signal Protocol keys
- [ ] Key exchange mechanism
- [ ] Message encryption/decryption
- [ ] Media encryption

### Phase 4: Group Chats
- [ ] Group creation and management
- [ ] Group message routing
- [ ] Group membership sync
- [ ] Group media support

### Phase 5: Advanced Features
- [ ] Voice notes
- [ ] Video messages
- [ ] Document sharing
- [ ] Message reactions
- [ ] Reply/Quote messages

### Phase 6: Polish
- [ ] Typing indicators
- [ ] Online/presence status
- [ ] Message search
- [ ] Chat backup/restore
- [ ] Multi-device support

---

## Technology Stack Summary

| Layer | Technology | Purpose |
|-------|------------|---------|
| Mobile Framework | Expo/React Native | Cross-platform app |
| Local Database | expo-sqlite or op-sqlite | Offline message storage |
| Real-time Messaging | NATS JetStream | Message delivery |
| Server API | Hono + tRPC | REST/IPC endpoints |
| Authentication | Better Auth | User registration |
| Auth Database | PostgreSQL | User accounts only |
| Media Storage | Cloudflare R2/S3 | Temporary media files |
| Push Notifications | Expo Push Service | Offline alerts |
| E2E Encryption | libsignal | Message encryption |

---

## Package Structure

```
hira/
├── apps/
│   ├── native/                 # React Native mobile app
│   │   ├── app/               # Expo Router screens
│   │   ├── components/        # UI components
│   │   ├── lib/
│   │   │   ├── db/           # SQLite database layer
│   │   │   ├── nats/         # NATS client
│   │   │   ├── crypto/       # E2E encryption
│   │   │   └── sync/         # Offline sync manager
│   │   └── hooks/            # React hooks
│   │
│   └── server/               # Hono API server
│       └── src/
│           ├── routes/       # API endpoints
│           ├── nats/         # NATS handlers
│           ├── push/         # Push notification service
│           └── media/        # Media upload handling
│
├── packages/
│   ├── db/                   # PostgreSQL + Drizzle (auth only)
│   ├── auth/                 # Better Auth config
│   ├── api/                  # tRPC routers
│   ├── nats/                 # Shared NATS types/config
│   ├── crypto/               # Shared crypto utilities
│   └── types/                # Shared TypeScript types
```

---

## Security Considerations

1. **Key Storage**: Private keys stored in device secure enclave
2. **Forward Secrecy**: New session keys per message via Double Ratchet
3. **Authentication**: Session tokens with secure refresh mechanism
4. **Transport**: TLS 1.3 for all network communication
5. **Media**: Encrypted at rest, deleted after delivery confirmation
6. **Metadata**: Minimal server logs, no message content stored

---

## Scalability Notes

- NATS JetStream supports horizontal scaling
- Each user gets isolated inbox stream
- Media stored in object storage, not database
- PostgreSQL only for auth, minimal load
- Push notifications via Expo, handles platform complexity
