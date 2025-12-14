import { StatusColors } from '@/constants/theme';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

type StatusType = 'connected' | 'connecting' | 'disconnected' | 'error' | 'active' | 'inactive';

interface StatusIndicatorProps {
    status: StatusType;
    message: string;
}

export function StatusIndicator({ status, message }: StatusIndicatorProps) {
    const getStatusStyle = () => {
        switch (status) {
            case 'connected':
            case 'active':
                return {
                    backgroundColor: 'rgba(81, 207, 102, 0.2)',
                    borderColor: 'rgba(81, 207, 102, 0.3)',
                    textColor: StatusColors.good,
                    icon: 'check-circle' as const,
                };
            case 'connecting':
                return {
                    backgroundColor: 'rgba(255, 193, 7, 0.2)',
                    borderColor: 'rgba(255, 193, 7, 0.3)',
                    textColor: StatusColors.warning,
                    icon: 'sync' as const,
                };
            case 'error':
            case 'disconnected':
            case 'inactive':
                return {
                    backgroundColor: 'rgba(255, 107, 107, 0.2)',
                    borderColor: 'rgba(255, 107, 107, 0.3)',
                    textColor: StatusColors.alert,
                    icon: 'error-outline' as const,
                };
            default:
                return {
                    backgroundColor: 'rgba(79, 172, 254, 0.2)',
                    borderColor: 'rgba(79, 172, 254, 0.3)',
                    textColor: StatusColors.info,
                    icon: 'info-outline' as const,
                };
        }
    };

    const style = getStatusStyle();

    return (
        <View
            style={[
                styles.container,
                {
                    backgroundColor: style.backgroundColor,
                    borderColor: style.borderColor,
                },
            ]}
        >
            <MaterialIcons name={style.icon} size={18} color={style.textColor} />
            <Text style={[styles.text, { color: style.textColor }]}>{message}</Text>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 10,
        paddingHorizontal: 14,
        borderRadius: 8,
        borderWidth: 1,
        marginTop: 12,
    },
    text: {
        marginLeft: 8,
        fontSize: 14,
        fontWeight: '500',
    },
});
