import React from 'react';
import {
    View,
    Text,
    FlatList,
    TouchableOpacity,
    StyleSheet,
    Image,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useChat, type Conversation } from '@/lib/chat/context';
import { useColorScheme } from '@/lib/use-color-scheme';
import { NAV_THEME } from '@/lib/constants';

function formatTime(timestamp: number): string {
    const date = new Date(timestamp);
    const now = new Date();
    const diff = now.getTime() - date.getTime();
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));

    if (days === 0) {
        return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } else if (days === 1) {
        return 'Yesterday';
    } else if (days < 7) {
        return date.toLocaleDateString([], { weekday: 'short' });
    } else {
        return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
    }
}

function getConversationName(conversation: Conversation): string {
    if (conversation.name) {
        return conversation.name;
    }
    if (conversation.type === 'direct' && conversation.participants.length > 0) {
        // Find the other participant (not current user)
        const otherParticipant = conversation.participants.find(
            (p) => p.userName !== 'You'
        );
        return otherParticipant?.userName || 'Unknown';
    }
    return 'Unknown';
}

function getAvatarText(conversation: Conversation): string {
    const name = getConversationName(conversation);
    return name.charAt(0).toUpperCase();
}

interface ConversationListItemProps {
    conversation: Conversation;
    onPress: () => void;
}

function ConversationListItem({ conversation, onPress }: ConversationListItemProps) {
    const { colorScheme } = useColorScheme();
    const theme = colorScheme === 'dark' ? NAV_THEME.dark : NAV_THEME.light;
    const name = getConversationName(conversation);
    const avatarText = getAvatarText(conversation);

    return (
        <TouchableOpacity
            style={[styles.conversationItem, { borderBottomColor: theme.border }]}
            onPress={onPress}
            activeOpacity={0.7}
        >
            <View style={[styles.avatar, { backgroundColor: theme.primary }]}>
                <Text style={styles.avatarText}>{avatarText}</Text>
            </View>
            <View style={styles.conversationContent}>
                <View style={styles.conversationHeader}>
                    <Text
                        style={[styles.conversationName, { color: theme.text }]}
                        numberOfLines={1}
                    >
                        {name}
                    </Text>
                    {conversation.lastMessageAt && (
                        <Text style={[styles.timestamp, { color: theme.text, opacity: 0.6 }]}>
                            {formatTime(conversation.lastMessageAt)}
                        </Text>
                    )}
                </View>
                <View style={styles.conversationFooter}>
                    <Text
                        style={[styles.lastMessage, { color: theme.text, opacity: 0.7 }]}
                        numberOfLines={1}
                    >
                        Tap to start chatting
                    </Text>
                    {conversation.unreadCount > 0 && (
                        <View style={[styles.unreadBadge, { backgroundColor: theme.notification }]}>
                            <Text style={styles.unreadText}>{conversation.unreadCount}</Text>
                        </View>
                    )}
                </View>
            </View>
        </TouchableOpacity>
    );
}

export function ConversationList() {
    const router = useRouter();
    const { conversations, setActiveConversation } = useChat();
    const { colorScheme } = useColorScheme();
    const theme = colorScheme === 'dark' ? NAV_THEME.dark : NAV_THEME.light;

    const handleConversationPress = (conversation: Conversation) => {
        setActiveConversation(conversation);
        router.push('/chat');
    };

    if (conversations.length === 0) {
        return (
            <View style={[styles.emptyContainer, { backgroundColor: theme.background }]}>
                <Text style={[styles.emptyTitle, { color: theme.text }]}>
                    No conversations yet
                </Text>
                <Text style={[styles.emptySubtitle, { color: theme.text, opacity: 0.7 }]}>
                    Start a new chat to begin messaging
                </Text>
            </View>
        );
    }

    return (
        <FlatList
            data={conversations}
            keyExtractor={(item) => item.id}
            renderItem={({ item }) => (
                <ConversationListItem
                    conversation={item}
                    onPress={() => handleConversationPress(item)}
                />
            )}
            style={[styles.list, { backgroundColor: theme.background }]}
        />
    );
}

const styles = StyleSheet.create({
    list: {
        flex: 1,
    },
    conversationItem: {
        flexDirection: 'row',
        padding: 16,
        borderBottomWidth: 0.5,
    },
    avatar: {
        width: 50,
        height: 50,
        borderRadius: 25,
        justifyContent: 'center',
        alignItems: 'center',
    },
    avatarText: {
        color: 'white',
        fontSize: 20,
        fontWeight: '600',
    },
    conversationContent: {
        flex: 1,
        marginLeft: 12,
        justifyContent: 'center',
    },
    conversationHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
    },
    conversationName: {
        fontSize: 16,
        fontWeight: '600',
        flex: 1,
    },
    timestamp: {
        fontSize: 12,
        marginLeft: 8,
    },
    conversationFooter: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginTop: 4,
    },
    lastMessage: {
        fontSize: 14,
        flex: 1,
    },
    unreadBadge: {
        minWidth: 20,
        height: 20,
        borderRadius: 10,
        justifyContent: 'center',
        alignItems: 'center',
        paddingHorizontal: 6,
        marginLeft: 8,
    },
    unreadText: {
        color: 'white',
        fontSize: 12,
        fontWeight: '600',
    },
    emptyContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        padding: 32,
    },
    emptyTitle: {
        fontSize: 20,
        fontWeight: '600',
        marginBottom: 8,
    },
    emptySubtitle: {
        fontSize: 16,
        textAlign: 'center',
    },
});
