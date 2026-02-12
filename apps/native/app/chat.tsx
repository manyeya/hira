import React, { useState, useCallback } from 'react';
import { View, StyleSheet, Text, TouchableOpacity, Alert } from 'react-native';
import { useRouter, Stack } from 'expo-router';
import { useChat } from '@/lib/chat/context';
import { MessageList } from '@/components/chat/message-list';
import { MessageInput } from '@/components/chat/message-input';
import { useColorScheme } from '@/lib/use-color-scheme';
import { NAV_THEME } from '@/lib/constants';

function getConversationName(conversation: NonNullable<ReturnType<typeof useChat>['activeConversation']>): string {
    if (conversation.name) {
        return conversation.name;
    }
    if (conversation.type === 'direct' && conversation.participants.length > 0) {
        const otherParticipant = conversation.participants.find(
            (p) => p.userName !== 'You'
        );
        return otherParticipant?.userName || 'Unknown';
    }
    return 'Unknown';
}

export default function ChatScreen() {
    const router = useRouter();
    const { activeConversation, messages, sendMessage, startTyping, stopTyping, isConnected } = useChat();
    const [isSending, setIsSending] = useState(false);
    const { colorScheme } = useColorScheme();
    const theme = colorScheme === 'dark' ? NAV_THEME.dark : NAV_THEME.light;

    const handleSend = useCallback(async (message: string) => {
        if (!activeConversation) return;

        const recipient = activeConversation.participants.find(
            (p) => p.userName !== 'You'
        );
        if (!recipient) return;

        setIsSending(true);
        try {
            await sendMessage(recipient.userId, message);
        } catch (error) {
            console.error('Failed to send message:', error);
            Alert.alert('Error', 'Failed to send message. It will be retried when connected.');
        } finally {
            setIsSending(false);
        }
    }, [activeConversation, sendMessage]);

    const handleTypingStart = useCallback(() => {
        if (activeConversation) {
            startTyping(activeConversation.id);
        }
    }, [activeConversation, startTyping]);

    const handleTypingStop = useCallback(() => {
        if (activeConversation) {
            stopTyping(activeConversation.id);
        }
    }, [activeConversation, stopTyping]);

    if (!activeConversation) {
        return (
            <View style={[styles.container, { backgroundColor: theme.background }]}>
                <Text style={[styles.errorText, { color: theme.text }]}>
                    Conversation not found
                </Text>
            </View>
        );
    }

    const conversationName = getConversationName(activeConversation);

    return (
        <View style={[styles.container, { backgroundColor: theme.background }]}>
            <Stack.Screen
                options={{
                    title: conversationName,
                    headerShown: true,
                    headerStyle: {
                        backgroundColor: theme.background,
                    },
                    headerTintColor: theme.text,
                    headerShadowVisible: false,
                    headerLeft: () => (
                        <TouchableOpacity onPress={() => router.back()}>
                            <Text style={[styles.backButton, { color: theme.primary }]}>← Back</Text>
                        </TouchableOpacity>
                    ),
                }}
            />

            {!isConnected && (
                <View style={[styles.offlineBanner, { backgroundColor: theme.notification }]}>
                    <Text style={styles.offlineText}>Connecting...</Text>
                </View>
            )}

            <MessageList messages={messages} />

            <MessageInput
                onSend={handleSend}
                onTypingStart={handleTypingStart}
                onTypingStop={handleTypingStop}
                isLoading={isSending}
            />
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
    errorText: {
        fontSize: 16,
        textAlign: 'center',
        marginTop: 32,
    },
    backButton: {
        fontSize: 16,
        marginLeft: 8,
    },
    offlineBanner: {
        paddingVertical: 8,
        paddingHorizontal: 16,
    },
    offlineText: {
        color: 'white',
        fontSize: 14,
        textAlign: 'center',
    },
});
