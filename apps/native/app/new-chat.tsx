import React, { useState, useCallback } from 'react';
import {
    View,
    Text,
    TextInput,
    TouchableOpacity,
    StyleSheet,
    FlatList,
    Alert,
    ActivityIndicator,
} from 'react-native';
import { useRouter, Stack } from 'expo-router';
import { useChat } from '@/lib/chat/context';
import { useColorScheme } from '@/lib/use-color-scheme';
import { NAV_THEME } from '@/lib/constants';
import { trpcClient } from '@/utils/trpc';
import { useQuery } from '@tanstack/react-query';

interface UserResult {
    id: string;
    name: string | null;
    phone: string | null;
    image: string | null;
}

export default function NewChatScreen() {
    const router = useRouter();
    const { createNewConversation, setActiveConversation } = useChat();
    const [searchQuery, setSearchQuery] = useState('');
    const [isCreating, setIsCreating] = useState(false);
    const { colorScheme } = useColorScheme();
    const theme = colorScheme === 'dark' ? NAV_THEME.dark : NAV_THEME.light;

  // Search users using tRPC client
  const { data: searchResults, isLoading: isSearching } = useQuery({
    queryKey: ['users', 'search', searchQuery],
    queryFn: () => trpcClient.users.search.query({ query: searchQuery, limit: 20 }),
    enabled: searchQuery.length >= 2,
  });

    const handleUserSelect = useCallback(async (user: UserResult) => {
        setIsCreating(true);
        try {
            const conversation = await createNewConversation(
                user.id,
                user.name || 'Unknown',
                user.phone || ''
            );
            setActiveConversation(conversation);
            router.replace('/chat');
        } catch (error) {
            console.error('Failed to create conversation:', error);
            Alert.alert('Error', 'Failed to start conversation');
        } finally {
            setIsCreating(false);
        }
    }, [createNewConversation, setActiveConversation, router]);

    const renderUser = ({ item }: { item: UserResult }) => (
        <TouchableOpacity
            style={[styles.userItem, { borderBottomColor: theme.border }]}
            onPress={() => handleUserSelect(item)}
            disabled={isCreating}
            activeOpacity={0.7}
        >
            <View style={[styles.userAvatar, { backgroundColor: theme.primary }]}>
                <Text style={styles.userAvatarText}>
                    {(item.name || 'U').charAt(0).toUpperCase()}
                </Text>
            </View>
            <View style={styles.userInfo}>
                <Text style={[styles.userName, { color: theme.text }]}>{item.name || 'Unknown'}</Text>
                <Text style={[styles.userPhone, { color: theme.text, opacity: 0.6 }]}>
                    {item.phone || 'No phone'}
                </Text>
            </View>
        </TouchableOpacity>
    );

    return (
        <View style={[styles.container, { backgroundColor: theme.background }]}>
            <Stack.Screen
                options={{
                    title: 'New Chat',
                    headerShown: true,
                    headerStyle: {
                        backgroundColor: theme.background,
                    },
                    headerTintColor: theme.text,
                    headerShadowVisible: false,
                }}
            />

            <View style={styles.searchContainer}>
                <TextInput
                    style={[styles.searchInput, { backgroundColor: theme.card, color: theme.text, borderColor: theme.border }]}
                    placeholder="Search by name or phone number"
                    placeholderTextColor={theme.text + '60'}
                    value={searchQuery}
                    onChangeText={setSearchQuery}
                    autoFocus
                />
            </View>

            {isSearching && (
                <View style={styles.loadingContainer}>
                    <ActivityIndicator size="large" color={theme.primary} />
                </View>
            )}

            {!isSearching && searchQuery.length >= 2 && (!searchResults || searchResults.length === 0) && (
                <View style={styles.emptyContainer}>
                    <Text style={[styles.emptyText, { color: theme.text, opacity: 0.6 }]}>
                        No users found
                    </Text>
                </View>
            )}

            {!isSearching && searchQuery.length < 2 && (
                <View style={styles.emptyContainer}>
                    <Text style={[styles.emptyText, { color: theme.text, opacity: 0.6 }]}>
                        Enter at least 2 characters to search
                    </Text>
                </View>
            )}

            {searchResults && searchResults.length > 0 && (
                <FlatList
                    data={searchResults as UserResult[]}
                    keyExtractor={(item) => item.id}
                    renderItem={renderUser}
                    style={styles.userList}
                />
            )}

            {isCreating && (
                <View style={styles.overlay}>
                    <ActivityIndicator size="large" color={theme.primary} />
                </View>
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
    searchContainer: {
        padding: 16,
    },
    searchInput: {
        height: 48,
        borderRadius: 12,
        paddingHorizontal: 16,
        fontSize: 16,
        borderWidth: 1,
    },
    loadingContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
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
    userList: {
        flex: 1,
    },
    userItem: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: 16,
        borderBottomWidth: 0.5,
    },
    userAvatar: {
        width: 48,
        height: 48,
        borderRadius: 24,
        justifyContent: 'center',
        alignItems: 'center',
    },
    userAvatarText: {
        color: 'white',
        fontSize: 18,
        fontWeight: '600',
    },
    userInfo: {
        marginLeft: 12,
        flex: 1,
    },
    userName: {
        fontSize: 16,
        fontWeight: '500',
    },
    userPhone: {
        fontSize: 14,
        marginTop: 2,
    },
    overlay: {
        ...StyleSheet.absoluteFillObject,
        backgroundColor: 'rgba(0,0,0,0.3)',
        justifyContent: 'center',
        alignItems: 'center',
    },
});
