import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

interface ChatBubbleProps {
    role: 'user' | 'bot';
    content: string;
}

export function ChatBubble({ role, content }: ChatBubbleProps) {
    const isBot = role === 'bot';

    return (
        <View style={[styles.container, isBot ? styles.botContainer : styles.userContainer]}>
            <View style={[styles.bubble, isBot ? styles.botBubble : styles.userBubble]}>
                <Text style={[styles.text, isBot ? styles.botText : styles.userText]}>
                    {content}
                </Text>
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        marginVertical: 6,
        maxWidth: '85%',
    },
    botContainer: {
        alignSelf: 'flex-start',
    },
    userContainer: {
        alignSelf: 'flex-end',
    },
    bubble: {
        paddingVertical: 12,
        paddingHorizontal: 16,
        borderRadius: 16,
    },
    botBubble: {
        backgroundColor: 'rgba(79, 172, 254, 0.2)',
        borderBottomLeftRadius: 4,
    },
    userBubble: {
        backgroundColor: 'rgba(255, 255, 255, 0.1)',
        borderBottomRightRadius: 4,
    },
    text: {
        fontSize: 15,
        lineHeight: 22,
    },
    botText: {
        color: '#e1f5fe',
    },
    userText: {
        color: '#ffffff',
    },
});
