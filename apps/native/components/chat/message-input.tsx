import React, { useState, useRef } from 'react';
import {
    View,
    TextInput,
    TouchableOpacity,
    StyleSheet,
    Text,
    ActivityIndicator,
} from 'react-native';
import { useColorScheme } from '@/lib/use-color-scheme';
import { NAV_THEME } from '@/lib/constants';

interface MessageInputProps {
    onSend: (message: string) => void;
    onTypingStart?: () => void;
    onTypingStop?: () => void;
    isLoading?: boolean;
    placeholder?: string;
}

export function MessageInput({
    onSend,
    onTypingStart,
    onTypingStop,
    isLoading = false,
    placeholder = 'Type a message...',
}: MessageInputProps) {
    const [message, setMessage] = useState('');
    const [isTyping, setIsTyping] = useState(false);
    const typingTimeoutRef = useRef<NodeJS.Timeout | null>(null);
    const inputRef = useRef<TextInput>(null);

    const { colorScheme } = useColorScheme();
    const theme = colorScheme === 'dark' ? NAV_THEME.dark : NAV_THEME.light;

    const handleTextChange = (text: string) => {
        setMessage(text);

        // Handle typing indicators
        if (text.length > 0 && !isTyping) {
            setIsTyping(true);
            onTypingStart?.();
        }

        // Clear existing timeout
        if (typingTimeoutRef.current) {
            clearTimeout(typingTimeoutRef.current);
        }

        // Set new timeout to stop typing indicator
        typingTimeoutRef.current = setTimeout(() => {
            setIsTyping(false);
            onTypingStop?.();
        }, 2000);
    };

    const handleSend = () => {
        if (message.trim() && !isLoading) {
            onSend(message.trim());
            setMessage('');
            setIsTyping(false);
            onTypingStop?.();
            if (typingTimeoutRef.current) {
                clearTimeout(typingTimeoutRef.current);
            }
            inputRef.current?.focus();
        }
    };

    const canSend = message.trim().length > 0 && !isLoading;

    return (
        <View style={[styles.container, { backgroundColor: theme.background, borderTopColor: theme.border }]}>
            <View style={[styles.inputContainer, { backgroundColor: theme.card, borderColor: theme.border }]}>
                <TextInput
                    ref={inputRef}
                    style={[styles.input, { color: theme.text }]}
                    value={message}
                    onChangeText={handleTextChange}
                    placeholder={placeholder}
                    placeholderTextColor={theme.text + '60'}
                    multiline
                    maxLength={4096}
                    editable={!isLoading}
                />
                <TouchableOpacity
                    style={[
                        styles.sendButton,
                        { backgroundColor: canSend ? theme.primary : theme.border },
                    ]}
                    onPress={handleSend}
                    disabled={!canSend}
                    activeOpacity={0.7}
                >
                    {isLoading ? (
                        <ActivityIndicator size="small" color="white" />
                    ) : (
                        <Text style={styles.sendButtonText}>Send</Text>
                    )}
                </TouchableOpacity>
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        paddingHorizontal: 12,
        paddingVertical: 8,
        borderTopWidth: 1,
    },
    inputContainer: {
        flexDirection: 'row',
        alignItems: 'flex-end',
        borderRadius: 20,
        borderWidth: 1,
        paddingLeft: 16,
        paddingRight: 4,
        paddingVertical: 4,
    },
    input: {
        flex: 1,
        fontSize: 16,
        maxHeight: 100,
        paddingVertical: 8,
    },
    sendButton: {
        paddingHorizontal: 16,
        paddingVertical: 8,
        borderRadius: 16,
        marginLeft: 8,
    },
    sendButtonText: {
        color: 'white',
        fontSize: 14,
        fontWeight: '600',
    },
});
