import React, { useRef, useEffect } from 'react';
import {
    View,
    Text,
    FlatList,
    StyleSheet,
    Image,
} from 'react-native';
import { useChat, type Message } from '@/lib/chat/context';
import { useColorScheme } from '@/lib/use-color-scheme';
import { NAV_THEME } from '@/lib/constants';

function formatMessageTime(timestamp: number): string {
    const date = new Date(timestamp);
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function getStatusIcon(status: string): string {
    switch (status) {
        case 'sending':
            return '○';
        case 'sent':
            return '✓';
        case 'delivered':
            return '✓✓';
        case 'read':
            return '✓✓';
        case 'failed':
            return '✗';
        default:
            return '';
    }
}

interface MessageBubbleProps {
    message: Message;
    isOwn: boolean;
}

function MessageBubble({ message, isOwn }: MessageBubbleProps) {
    const { colorScheme } = useColorScheme();
    const theme = colorScheme === 'dark' ? NAV_THEME.dark : NAV_THEME.light;

    return (
        <View
            style={[
                styles.messageContainer,
                isOwn ? styles.ownMessageContainer : styles.otherMessageContainer,
            ]}
        >
            <View
                style={[
                    styles.messageBubble,
                    isOwn
                        ? { backgroundColor: theme.primary }
                        : { backgroundColor: theme.card, borderColor: theme.border, borderWidth: 1 },
                ]}
            >
                {message.type !== 'text' && (
                    <View style={styles.mediaContainer}>
                        <Text style={[styles.mediaPlaceholder, { color: isOwn ? 'white' : theme.text }]}>
                            [{message.type.toUpperCase()}]
                        </Text>
                    </View>
                )}
                <Text
                    style={[
                        styles.messageText,
                        { color: isOwn ? 'white' : theme.text },
                    ]}
                >
                    {message.content}
                </Text>
                <View style={styles.messageFooter}>
                    <Text
                        style={[
                            styles.timeText,
                            { color: isOwn ? 'rgba(255,255,255,0.7)' : theme.text + '80' },
                        ]}
                    >
                        {formatMessageTime(message.createdAt)}
                    </Text>
                    {isOwn && (
                        <Text
                            style={[
                                styles.statusText,
                                message.status === 'read'
                                    ? { color: 'rgba(255,255,255,0.9)' }
                                    : { color: 'rgba(255,255,255,0.6)' },
                            ]}
                        >
                            {getStatusIcon(message.status)}
                        </Text>
                    )}
                </View>
            </View>
        </View>
    );
}

interface MessageListProps {
    messages: Message[];
}

export function MessageList({ messages }: MessageListProps) {
    const { colorScheme } = useColorScheme();
    const theme = colorScheme === 'dark' ? NAV_THEME.dark : NAV_THEME.light;
    const flatListRef = useRef<FlatList>(null);

    // Scroll to bottom when new messages arrive
    useEffect(() => {
        if (messages.length > 0) {
            setTimeout(() => {
                flatListRef.current?.scrollToEnd({ animated: true });
            }, 100);
        }
    }, [messages.length]);

    const renderItem = ({ item }: { item: Message }) => {
        const { activeConversation } = useChat();
        const currentUserId = activeConversation?.participants.find(
            (p) => p.userName === 'You'
        )?.userId;
        const isOwn = item.senderId === currentUserId || item.senderId !== activeConversation?.participants.find(
            (p) => p.userName !== 'You'
        )?.userId;

        return <MessageBubble message={item} isOwn={isOwn} />;
    };

    if (messages.length === 0) {
        return (
            <View style={[styles.emptyContainer, { backgroundColor: theme.background }]}>
                <Text style={[styles.emptyText, { color: theme.text, opacity: 0.6 }]}>
                    No messages yet. Start the conversation!
                </Text>
            </View>
        );
    }

    return (
        <FlatList
            ref={flatListRef}
            data={messages}
            keyExtractor={(item) => item.id}
            renderItem={renderItem}
            style={[styles.list, { backgroundColor: theme.background }]}
            contentContainerStyle={styles.listContent}
            onContentSizeChange={() => {
                flatListRef.current?.scrollToEnd({ animated: false });
            }}
        />
    );
}

const styles = StyleSheet.create({
    list: {
        flex: 1,
    },
    listContent: {
        paddingVertical: 16,
    },
    messageContainer: {
        marginHorizontal: 12,
        marginVertical: 4,
        maxWidth: '80%',
    },
    ownMessageContainer: {
        alignSelf: 'flex-end',
    },
    otherMessageContainer: {
        alignSelf: 'flex-start',
    },
    messageBubble: {
        borderRadius: 16,
        paddingHorizontal: 12,
        paddingVertical: 8,
        minWidth: 60,
    },
    messageText: {
        fontSize: 16,
        lineHeight: 22,
    },
    messageFooter: {
        flexDirection: 'row',
        justifyContent: 'flex-end',
        alignItems: 'center',
        marginTop: 4,
    },
    timeText: {
        fontSize: 11,
    },
    statusText: {
        fontSize: 12,
        marginLeft: 4,
    },
    mediaContainer: {
        marginBottom: 8,
    },
    mediaPlaceholder: {
        fontSize: 14,
        fontStyle: 'italic',
    },
    emptyContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        padding: 32,
    },
    emptyText: {
        fontSize: 16,
        textAlign: 'center',
    },
});
