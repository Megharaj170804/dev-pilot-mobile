import { Tabs } from 'expo-router';
import React from 'react';
import { AppIcon } from '../../src/components/AppIcon';
import { useApp } from '../../src/context/AppContext';

export default function TabLayout() {
  const { palette } = useApp();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        lazy: true,
        freezeOnBlur: true,
        animation: 'none',
        tabBarStyle: {
          backgroundColor: '#0d0b14',
          borderTopWidth: 2,
          borderTopColor: palette.primary,
          height: 64,
          paddingTop: 6,
          paddingBottom: 8,
        },
        tabBarLabelStyle: {
          fontSize: 10,
          fontWeight: '800',
          letterSpacing: 0.6,
          textTransform: 'uppercase',
        },
        tabBarActiveTintColor: palette.primaryInk,
        tabBarInactiveTintColor: 'rgba(255, 255, 255, 0.68)',
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Today',
          tabBarIcon: ({ color, size }) => <AppIcon name="today-outline" size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="sync-pr"
        options={{
          title: 'PR Sync',
          tabBarIcon: ({ color, size }) => <AppIcon name="git-pull-request-outline" size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="quick-task"
        options={{
          title: 'Quick Task',
          tabBarIcon: ({ color, size }) => <AppIcon name="add-circle-outline" size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="hierarchy"
        options={{
          title: 'Hierarchy',
          tabBarIcon: ({ color, size }) => <AppIcon name="layers-outline" size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="more"
        options={{
          title: 'Tools',
          tabBarIcon: ({ color, size }) => <AppIcon name="apps-outline" size={size} color={color} />,
        }}
      />
    </Tabs>
  );
}
