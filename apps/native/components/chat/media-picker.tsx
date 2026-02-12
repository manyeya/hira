import React, { useState } from 'react';
import {
    View,
    TouchableOpacity,
    StyleSheet,
    Text,
    Alert,
    ActivityIndicator,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import { useColorScheme } from '@/lib/use-color-scheme';
import { NAV_THEME } from '@/lib/constants';

interface MediaPickerProps {
    onImageSelected: (uri: string, fileName?: string, fileSize?: number) => void;
    onDocumentSelected: (uri: string, fileName?: string, fileSize?: number) => void;
    disabled?: boolean;
}

export function MediaPicker({ onImageSelected, onDocumentSelected, disabled }: MediaPickerProps) {
    const [isLoading, setIsLoading] = useState(false);
    const { colorScheme } = useColorScheme();
    const theme = colorScheme === 'dark' ? NAV_THEME.dark : NAV_THEME.light;

    const pickImage = async () => {
        try {
            setIsLoading(true);

            // Request permissions
            const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
            if (status !== 'granted') {
                Alert.alert('Permission Required', 'Please grant photo library access to send images.');
                return;
            }

            const result = await ImagePicker.launchImageLibraryAsync({
                mediaTypes: ImagePicker.MediaTypeOptions.Images,
                quality: 0.8,
                allowsEditing: false,
            });

            if (!result.canceled && result.assets[0]) {
                const asset = result.assets[0];
                onImageSelected(asset.uri, `image_${Date.now()}.jpg`, asset.fileSize);
            }
        } catch (error) {
            console.error('Failed to pick image:', error);
            Alert.alert('Error', 'Failed to pick image');
        } finally {
            setIsLoading(false);
        }
    };

    const takePhoto = async () => {
        try {
            setIsLoading(true);

            // Request permissions
            const { status } = await ImagePicker.requestCameraPermissionsAsync();
            if (status !== 'granted') {
                Alert.alert('Permission Required', 'Please grant camera access to take photos.');
                return;
            }

            const result = await ImagePicker.launchCameraAsync({
                mediaTypes: ImagePicker.MediaTypeOptions.Images,
                quality: 0.8,
                allowsEditing: false,
            });

            if (!result.canceled && result.assets[0]) {
                const asset = result.assets[0];
                onImageSelected(asset.uri, `photo_${Date.now()}.jpg`, asset.fileSize);
            }
        } catch (error) {
            console.error('Failed to take photo:', error);
            Alert.alert('Error', 'Failed to take photo');
        } finally {
            setIsLoading(false);
        }
    };

    const pickDocument = async () => {
        try {
            setIsLoading(true);

            const result = await DocumentPicker.getDocumentAsync({
                type: '*/*',
                copyToCacheDirectory: true,
            });

            if (!result.canceled && result.assets[0]) {
                const asset = result.assets[0];
                onDocumentSelected(asset.uri, asset.name, asset.size);
            }
        } catch (error) {
            console.error('Failed to pick document:', error);
            Alert.alert('Error', 'Failed to pick document');
        } finally {
            setIsLoading(false);
        }
    };

    const showOptions = () => {
        Alert.alert(
            'Attach Media',
            'Choose an option',
            [
                { text: 'Take Photo', onPress: takePhoto },
                { text: 'Choose from Gallery', onPress: pickImage },
                { text: 'Attach Document', onPress: pickDocument },
                { text: 'Cancel', style: 'cancel' },
            ],
            { cancelable: true }
        );
    };

    return (
        <TouchableOpacity
            style={[styles.container, disabled && styles.disabled]}
            onPress={showOptions}
            disabled={disabled || isLoading}
            activeOpacity={0.7}
        >
            {isLoading ? (
                <ActivityIndicator size="small" color={theme.primary} />
            ) : (
                <Text style={[styles.icon, { color: disabled ? theme.border : theme.primary }]}>
                    📎
                </Text>
            )}
        </TouchableOpacity>
    );
}

const styles = StyleSheet.create({
    container: {
        padding: 8,
    },
    disabled: {
        opacity: 0.5,
    },
    icon: {
        fontSize: 20,
    },
});
