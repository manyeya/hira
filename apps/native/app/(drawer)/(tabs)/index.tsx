import { View, StyleSheet, Text, TouchableOpacity } from 'react-native';
import { useRouter } from 'expo-router';
import { Container } from '@/components/container';
import { ConversationList } from '@/components/chat/conversation-list';
import { useChat } from '@/lib/chat/context';
import { useColorScheme } from '@/lib/use-color-scheme';
import { NAV_THEME } from '@/lib/constants';

export default function TabOne() {
  const router = useRouter();
  const { colorScheme } = useColorScheme();
  const theme = colorScheme === 'dark' ? NAV_THEME.dark : NAV_THEME.light;
  const { isConnected, isInitialized } = useChat();

  return (
    <Container>
      <View style={styles.container}>
        <View style={[styles.header, { borderBottomColor: theme.border }]}>
          <Text style={[styles.title, { color: theme.text }]}>Chats</Text>
          {!isConnected && (
            <View style={[styles.statusBadge, { backgroundColor: theme.notification }]}>
              <Text style={styles.statusText}>Connecting...</Text>
            </View>
          )}
        </View>
        <ConversationList />
        <TouchableOpacity
          style={[styles.newChatButton, { backgroundColor: theme.primary }]}
          onPress={() => router.push('/new-chat')}
          activeOpacity={0.7}
        >
          <Text style={styles.newChatButtonText}>+</Text>
        </TouchableOpacity>
      </View>
    </Container>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
  },
  statusBadge: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
  },
  statusText: {
    color: 'white',
    fontSize: 12,
    fontWeight: '500',
  },
  newChatButton: {
    position: 'absolute',
    bottom: 24,
    right: 24,
    width: 56,
    height: 56,
    borderRadius: 28,
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 5,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
  },
  newChatButtonText: {
    color: 'white',
    fontSize: 28,
    fontWeight: '300',
  },
});
