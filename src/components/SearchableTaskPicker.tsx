import React, { useMemo, useState } from 'react';
import { FlatList, Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SEARCH_PICKER_MAX_RESULTS } from '../constants/config';
import { GTA_HARD_SHADOW } from '../constants/gtaTheme';
import { RADII, SPACING } from '../constants/theme';
import { useThemePalette } from '../context/AppContext';
import type { OpenIssueItem, TrackerNode } from '../types';
import { AppIcon } from './AppIcon';
import { Badge } from './ui';

export interface PickableTask {
  id: number;
  subject: string;
  project: string;
  project_id: number;
  status: string;
  tracker: string;
  isMine: boolean;
}

export function buildTaskPickerOptions(
  myTasks: TrackerNode[],
  openIssues: OpenIssueItem[],
  projectId: number | null,
  projectsById: Map<number, string>
): PickableTask[] {
  const seen = new Set<number>();
  const mine: PickableTask[] = [];
  for (const t of myTasks) {
    if (seen.has(t.id)) continue;
    seen.add(t.id);
    mine.push({
      id: t.id,
      subject: t.subject,
      project: projectsById.get(t.project_id) || '',
      project_id: t.project_id,
      status: t.status || 'Open',
      tracker: t.tracker,
      isMine: true,
    });
  }

  const others: PickableTask[] = [];
  for (const o of openIssues) {
    if (seen.has(o.id)) continue;
    if (projectId && projectId !== 0 && o.project_id !== projectId) continue;
    seen.add(o.id);
    others.push({
      id: o.id,
      subject: o.subject,
      project: o.project || projectsById.get(o.project_id) || '',
      project_id: o.project_id,
      status: o.status || 'Open',
      tracker: o.tracker,
      isMine: false,
    });
  }
  return [...mine, ...others];
}

export function filterTaskOptions(options: PickableTask[], query: string): PickableTask[] {
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const matched = !words.length
    ? options
    : options.filter(item => {
        const hay = `#${item.id} ${item.id} ${item.project} ${item.subject} ${item.status} ${item.tracker}`.toLowerCase();
        return words.every(w => hay.includes(w));
      });
  return matched.slice(0, SEARCH_PICKER_MAX_RESULTS);
}

export function formatTaskPickerLabel(item: PickableTask): string {
  const proj = item.project ? ` · ${item.project}` : '';
  return `#${item.id}${proj} · ${item.subject} (${item.status})`;
}

export function SearchableTaskPicker({
  label,
  selectedId,
  selectedLabel,
  options,
  loading = false,
  onSelect,
}: {
  label?: string;
  selectedId: number | null;
  selectedLabel?: string;
  options: PickableTask[];
  loading?: boolean;
  onSelect: (task: PickableTask) => void;
}) {
  const { palette } = useThemePalette();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');

  const activeItem = useMemo(
    () => options.find(o => o.id === selectedId) || null,
    [options, selectedId]
  );

  const filtered = useMemo(() => filterTaskOptions(options, query), [options, query]);

  const handleClose = () => {
    setOpen(false);
    setQuery('');
  };

  return (
    <View style={styles.wrap}>
      {label ? <Text style={[styles.label, { color: palette.text2 }]}>{label}</Text> : null}
      <Pressable
        onPress={() => setOpen(true)}
        style={[
          styles.trigger,
          {
            backgroundColor: palette.surface2,
            borderColor: palette.border,
          },
        ]}
      >
        <Text
          style={{
            flex: 1,
            color: activeItem || selectedLabel ? palette.text : palette.textSubtle,
            fontSize: 13.5,
          }}
          numberOfLines={1}
        >
          {activeItem
            ? formatTaskPickerLabel(activeItem)
            : selectedLabel || (loading ? 'Loading open issues…' : 'Search & pick a task…')}
        </Text>
        <AppIcon name="search" size={16} color={palette.primaryInk} />
      </Pressable>

      <Modal visible={open} transparent animationType="slide" onRequestClose={handleClose}>
        <Pressable style={styles.backdrop} onPress={handleClose}>
          <Pressable
            style={[
              styles.sheet,
              GTA_HARD_SHADOW,
              {
                backgroundColor: palette.panel,
                borderColor: palette.primary,
              },
            ]}
          >
            <View style={[styles.header, { borderBottomColor: palette.borderSubtle }]}>
              <Text style={[styles.headerTitle, { color: palette.primaryInk }]}>Pick Task</Text>
              <Pressable onPress={handleClose}>
                <AppIcon name="close" size={20} color={palette.textMuted} />
              </Pressable>
            </View>

            <View style={[styles.searchRow, { borderBottomColor: palette.borderSubtle }]}>
              <AppIcon name="search" size={16} color={palette.textMuted} />
              <TextInput
                value={query}
                onChangeText={setQuery}
                placeholder="Match all words (id, project, title, status)…"
                placeholderTextColor={palette.textSubtle}
                autoFocus
                style={[styles.searchInput, { color: palette.text }]}
              />
              {query ? (
                <Pressable onPress={() => setQuery('')}>
                  <AppIcon name="close" size={16} color={palette.textMuted} />
                </Pressable>
              ) : null}
            </View>

            <Text style={[styles.metaNote, { color: palette.textMuted }]}>
              {loading
                ? 'Loading open issues across projects (first load can take ~20s)…'
                : `Showing ${filtered.length} result(s) (max ${SEARCH_PICKER_MAX_RESULTS}) · Your tasks first`}
            </Text>

            <FlatList
              data={filtered}
              keyExtractor={item => String(item.id)}
              keyboardShouldPersistTaps="handled"
              style={{ maxHeight: 420 }}
              ListEmptyComponent={
                <View style={styles.empty}>
                  <Text style={{ color: palette.textMuted, fontSize: 13 }}>No matching tasks found.</Text>
                </View>
              }
              renderItem={({ item }) => {
                const isSelected = item.id === selectedId;
                return (
                  <Pressable
                    onPress={() => {
                      onSelect(item);
                      handleClose();
                    }}
                    style={[
                      styles.row,
                      { borderBottomColor: palette.borderSubtle },
                      isSelected && { backgroundColor: palette.primaryMuted },
                    ]}
                  >
                    <View style={{ flex: 1, gap: 3 }}>
                      <View style={styles.rowTop}>
                        <Badge label={item.isMine ? 'Mine' : 'Open'} tone={item.isMine ? 'primary' : 'neutral'} />
                        <Text style={{ color: palette.textSubtle, fontSize: 11.5 }}>#{item.id}</Text>
                        {item.project ? (
                          <Text style={{ color: palette.primaryInk, fontSize: 11, fontWeight: '700' }} numberOfLines={1}>
                            {item.project}
                          </Text>
                        ) : null}
                      </View>
                      <Text style={{ color: palette.text, fontSize: 13, fontWeight: '600' }} numberOfLines={2}>
                        {item.subject} ({item.status})
                      </Text>
                    </View>
                    {isSelected ? <AppIcon name="checkmark" size={18} color={palette.primaryInk} /> : null}
                  </Pressable>
                );
              }}
            />
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: 6,
  },
  label: {
    fontSize: 11.5,
    fontWeight: '800',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  trigger: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1.5,
    borderRadius: RADII.xs,
    paddingHorizontal: 12,
    paddingVertical: 11,
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.72)',
    justifyContent: 'flex-end',
  },
  sheet: {
    borderWidth: 2,
    borderTopWidth: 4,
    maxHeight: '84%',
    paddingBottom: 20,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
    borderBottomWidth: 1,
  },
  headerTitle: {
    fontSize: 15,
    fontWeight: '900',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: SPACING.lg,
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
  },
  metaNote: {
    fontSize: 11,
    paddingHorizontal: SPACING.lg,
    paddingTop: 8,
    paddingBottom: 4,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: SPACING.lg,
    paddingVertical: 11,
    borderBottomWidth: 1,
  },
  rowTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
  },
  empty: {
    padding: SPACING.xl,
    alignItems: 'center',
  },
});
