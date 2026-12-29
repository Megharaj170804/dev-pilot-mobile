import React, { useEffect, useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import {
  DAILY_TARGET_HOURS,
  LOG_TIME_HOUR_CHIPS,
  SPLIT_ABOVE_HOURS,
} from '../constants/config';
import { RADII, SPACING } from '../constants/theme';
import { useApp } from '../context/AppContext';
import { normalizeSpentOnDate, suggestTimeActivityId, toDateString } from '../domain/redmineUtils';
import { AiClient } from '../services/aiClient';
import { RedmineClient } from '../services/redmineClient';
import { SyncEngine } from '../services/syncEngine';
import type { OpenIssueItem, TimeActivity, TrackerNode } from '../types';
import {
  SearchableTaskPicker,
  buildTaskPickerOptions,
  type PickableTask,
} from './SearchableTaskPicker';
import { SplitTimeSection } from './SplitTimeSection';
import { Button, Chip, FieldInput, SelectField } from './ui';

export function LogTimeModal({
  visible,
  tasks,
  activities,
  initialTask,
  initialDate,
  initialHours,
  todayHours = 0,
  selectedProjectId = null,
  projectsById,
  openIssues = [],
  loadingOpenIssues = false,
  onClose,
  onSuccess,
}: {
  visible: boolean;
  tasks: TrackerNode[];
  activities: TimeActivity[];
  initialTask: TrackerNode | null;
  initialDate?: string;
  initialHours?: string;
  todayHours?: number;
  selectedProjectId?: number | null;
  projectsById?: Map<number, string>;
  openIssues?: OpenIssueItem[];
  loadingOpenIssues?: boolean;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const { palette, config, isOnline, showToast } = useApp();
  const [selectedTaskId, setSelectedTaskId] = useState<number | null>(null);
  const [selectedTaskMeta, setSelectedTaskMeta] = useState<PickableTask | null>(null);
  const [projectName, setProjectName] = useState('');
  const [dateStr, setDateStr] = useState(toDateString(new Date()));
  const [hoursStr, setHoursStr] = useState('');
  const [activityId, setActivityId] = useState<number | null>(null);
  const [contextNotes, setContextNotes] = useState('');
  const [comment, setComment] = useState('');
  const [splitEnabled, setSplitEnabled] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [drafting, setDrafting] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const projMap = useMemo(() => projectsById || new Map<number, string>(), [projectsById]);

  const pickerOptions = useMemo(
    () => buildTaskPickerOptions(tasks, openIssues, selectedProjectId, projMap),
    [tasks, openIssues, selectedProjectId, projMap]
  );

  useEffect(() => {
    if (!visible) return;
    const targetTask = initialTask || tasks[0] || null;
    setSelectedTaskId(targetTask?.id ?? null);
    setSelectedTaskMeta(
      targetTask
        ? {
            id: targetTask.id,
            subject: targetTask.subject,
            project: projMap.get(targetTask.project_id) || '',
            project_id: targetTask.project_id,
            status: targetTask.status || 'Open',
            tracker: targetTask.tracker,
            isMine: true,
          }
        : null
    );
    setProjectName(targetTask ? projMap.get(targetTask.project_id) || '' : '');
    setDateStr(initialDate || toDateString(new Date()));
    setHoursStr(initialHours || '');
    setActivityId(suggestTimeActivityId(targetTask?.subject, activities));
    setContextNotes('');
    setComment('');
    setSplitEnabled(true);
    setErrorMsg('');
  }, [visible, initialTask, initialDate, initialHours, tasks, activities, projMap]);

  // Fetch exact project name from GET /api/issue-lookup?id=<id> whenever selected task changes.
  useEffect(() => {
    if (!visible || !selectedTaskId || !config || !isOnline) return;
    let cancelled = false;
    RedmineClient.fetchIssueLookup(config, selectedTaskId)
      .then(info => {
        if (cancelled || !info?.project_name) return;
        setProjectName(info.project_name);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [visible, selectedTaskId, config, isOnline]);

  const activeTask = useMemo(() => {
    if (!selectedTaskId) return null;
    return (
      tasks.find(t => t.id === selectedTaskId) ||
      (selectedTaskMeta && selectedTaskMeta.id === selectedTaskId
        ? ({
            id: selectedTaskMeta.id,
            project_id: selectedTaskMeta.project_id,
            subject: selectedTaskMeta.subject,
            tracker: selectedTaskMeta.tracker,
            status: selectedTaskMeta.status,
            status_id: null,
            is_closed: false,
            done_ratio: null,
            priority: null,
            assigned_to: null,
            assigned_to_id: null,
            parent_id: null,
            estimated_hours: null,
            spent_hours: null,
            start_date: null,
            due_date: null,
            created_on: null,
            updated_on: null,
            is_mine: selectedTaskMeta.isMine,
          } as TrackerNode)
        : initialTask)
    );
  }, [selectedTaskId, tasks, selectedTaskMeta, initialTask]);

  const parsedHours = Number(hoursStr) || 0;
  const showSplitControls = Boolean(activeTask && parsedHours > SPLIT_ABOVE_HOURS);
  const isSplitting = showSplitControls && splitEnabled;
  const remainingToday = Math.max(0, Math.round((DAILY_TARGET_HOURS - todayHours) * 100) / 100);

  const handleSelectTask = (chosen: PickableTask) => {
    setSelectedTaskId(chosen.id);
    setSelectedTaskMeta(chosen);
    setProjectName(chosen.project || projMap.get(chosen.project_id) || '');
    setSplitEnabled(true);
    const suggested = suggestTimeActivityId(chosen.subject, activities);
    if (suggested) setActivityId(suggested);
  };

  const handleAiComment = async () => {
    if (!activeTask || !config) {
      setErrorMsg('Select an issue first.');
      return;
    }
    setDrafting(true);
    setErrorMsg('');
    try {
      const actName = activities.find(a => a.id === activityId)?.name || 'Development';
      const draft = await AiClient.generateTimeComment(
        config,
        {
          subject: activeTask.subject,
          tracker: activeTask.tracker,
          status: activeTask.status,
          activity: actName,
          hours: hoursStr,
          context: contextNotes,
        },
        isOnline
      );
      setComment(draft);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to generate comment');
    } finally {
      setDrafting(false);
    }
  };

  const handleSubmit = async () => {
    if (!activeTask) {
      setErrorMsg('Choose a Redmine issue.');
      return;
    }
    if (!parsedHours || parsedHours <= 0) {
      setErrorMsg('Enter valid hours (> 0).');
      return;
    }
    if (!activityId) {
      setErrorMsg('Select an activity type.');
      return;
    }
    setSubmitting(true);
    setErrorMsg('');
    try {
      const actName = activities.find(a => a.id === activityId)?.name || '';
      const res = await SyncEngine.logTime(
        {
          issue_id: activeTask.id,
          issue_subject: activeTask.subject,
          project_name: projectName,
          hours: parsedHours,
          activity_id: activityId,
          activity_name: actName,
          comments: comment.trim() || contextNotes.trim() || activeTask.subject,
          spent_on: normalizeSpentOnDate(dateStr),
        },
        isOnline
      );

      let toastMessage: string;
      if (res.queued) {
        toastMessage = `Saved ${parsedHours}h offline on #${activeTask.id} — queued for sync`;
      } else if (res.eod?.added === true) {
        toastMessage = 'Logged and added to the EOD sheet';
      } else if (res.eod?.added === false) {
        toastMessage = `Time logged — EOD sheet skipped: ${res.eod.error || 'unknown error'}`;
      } else {
        toastMessage = `Logged ${parsedHours}h on #${activeTask.id}`;
      }
      showToast(toastMessage);
      onSuccess();
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to log time');
    } finally {
      setSubmitting(false);
    }
  };

  if (!visible) return null;

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={[styles.sheet, { backgroundColor: palette.panel, borderColor: palette.primary }]}>
          <View style={[styles.header, { borderBottomColor: palette.borderSubtle }]}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.title, { color: palette.primaryInk }]}>Log Time</Text>
              <Text style={{ color: palette.textMuted, fontSize: 12 }} numberOfLines={1}>
                {activeTask ? `#${activeTask.id} · ${activeTask.subject}` : 'Select an issue'}
              </Text>
              {activeTask && projectName ? (
                <Text style={{ color: palette.teal, fontSize: 11.5, fontWeight: '700', marginTop: 2 }} numberOfLines={1}>
                  Project: {projectName}
                </Text>
              ) : null}
            </View>
            <Button label="Close" variant="ghost" size="sm" onPress={onClose} />
          </View>

          <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
            {!initialTask && (
              <SearchableTaskPicker
                label="Redmine Issue"
                selectedId={selectedTaskId}
                options={pickerOptions}
                loading={loadingOpenIssues}
                onSelect={handleSelectTask}
              />
            )}

            <View style={styles.row2}>
              <View style={{ flex: 1 }}>
                <FieldInput label="Date (YYYY-MM-DD)" value={dateStr} onChangeText={setDateStr} />
              </View>
              <View style={{ flex: 1 }}>
                <FieldInput
                  label="Hours"
                  value={hoursStr}
                  onChangeText={setHoursStr}
                  keyboardType="decimal-pad"
                  placeholder="e.g. 1.5"
                />
              </View>
            </View>

            <View style={styles.chipRow}>
              {LOG_TIME_HOUR_CHIPS.map(h => (
                <Chip
                  key={h}
                  label={h < 1 ? `${h * 60}m` : `${h}h`}
                  active={parsedHours === h}
                  onPress={() => setHoursStr(String(h))}
                />
              ))}
              {remainingToday > 0 && (
                <Chip
                  label={`Fill day (${remainingToday}h)`}
                  active={parsedHours === remainingToday}
                  onPress={() => setHoursStr(String(remainingToday))}
                />
              )}
            </View>

            <SelectField
              label="Activity"
              value={activityId}
              options={activities.map(a => ({ value: a.id, label: a.name }))}
              onChange={val => setActivityId(val)}
            />

            {showSplitControls && activeTask ? (
              <SplitTimeSection
                issueId={activeTask.id}
                activityId={activityId}
                totalHours={parsedHours}
                defaultDate={normalizeSpentOnDate(dateStr)}
                enabled={splitEnabled}
                onToggle={setSplitEnabled}
                onComplete={() => {
                  onSuccess();
                  onClose();
                }}
              />
            ) : null}

            {!isSplitting ? (
              <>
                <FieldInput
                  label="What did you do? (optional context for AI)"
                  value={contextNotes}
                  onChangeText={setContextNotes}
                  placeholder="Meeting topic, bug fixed, endpoint updated…"
                />

                <View style={styles.commentHead}>
                  <Text style={[styles.label, { color: palette.text2 }]}>Work-log Comment</Text>
                  <Button
                    label={drafting ? 'Writing…' : 'Write with AI'}
                    size="sm"
                    variant="ghost"
                    icon="sparkles"
                    loading={drafting}
                    onPress={handleAiComment}
                  />
                </View>
                <FieldInput
                  value={comment}
                  onChangeText={setComment}
                  multiline
                  placeholder="Summary of work completed…"
                />

                {errorMsg ? <Text style={{ color: palette.danger, fontSize: 12.5 }}>{errorMsg}</Text> : null}

                <Button
                  label={isOnline ? 'Log to Redmine' : 'Queue Time Log Offline'}
                  onPress={handleSubmit}
                  loading={submitting}
                  icon="time-outline"
                />
              </>
            ) : null}
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.72)',
    justifyContent: 'flex-end',
  },
  sheet: {
    borderWidth: 2,
    borderTopWidth: 4,
    maxHeight: '90%',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: SPACING.lg,
    borderBottomWidth: 1,
  },
  title: {
    fontSize: 16,
    fontWeight: '900',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  body: {
    padding: SPACING.lg,
    gap: SPACING.md,
    paddingBottom: 34,
  },
  row2: {
    flexDirection: 'row',
    gap: SPACING.md,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  commentHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  label: {
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
});
