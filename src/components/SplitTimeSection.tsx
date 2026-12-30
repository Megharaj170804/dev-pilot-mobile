import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import {
  DAILY_TARGET_HOURS,
  SPLIT_HOURS_STEP,
  SPLIT_MAX_ROWS,
  SPLIT_SUM_EPSILON,
} from '../constants/config';
import { GTA_MOBILE_COLORS } from '../constants/gtaTheme';
import { RADII, SPACING } from '../constants/theme';
import { useApp } from '../context/AppContext';
import { toDateString } from '../domain/redmineUtils';
import { RedmineClient } from '../services/redmineClient';
import type { SplitTimeRow } from '../types';
import { AppIcon } from './AppIcon';
import { Badge, Button, FieldInput } from './ui';

export function SplitTimeSection({
  issueId,
  activityId,
  totalHours,
  defaultDate,
  enabled,
  onToggle,
  onComplete,
}: {
  issueId: number;
  activityId: number | null;
  totalHours: number;
  defaultDate: string;
  enabled: boolean;
  onToggle: (next: boolean) => void;
  onComplete: (loggedCount: number, eodWarnings: number) => void;
}) {
  const { palette, config, isOnline, showToast } = useApp();
  const [prUrl, setPrUrl] = useState('');
  const [loggedByDay, setLoggedByDay] = useState<Record<string, number>>({});
  const [rows, setRows] = useState<SplitTimeRow[]>([]);
  const [statusNote, setStatusNote] = useState('');
  const [statusError, setStatusError] = useState(false);
  const [suggesting, setSuggesting] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const today = toDateString(new Date());

  // Changing task clears rows and reloads PR URL + logged_by_day.
  useEffect(() => {
    setRows([]);
    setPrUrl('');
    setLoggedByDay({});
    setStatusNote('');
    setStatusError(false);

    if (!config || config.mode !== 'server' || !isOnline || !issueId) return;
    let cancelled = false;
    RedmineClient.fetchSplitTimeInfo(config, issueId)
      .then(info => {
        if (cancelled) return;
        setPrUrl(info.pr_url || '');
        setLoggedByDay(info.logged_by_day || {});
      })
      .catch(() => {
        if (cancelled) return;
        setStatusNote('Could not prefill split info (requires DevPilot Server Proxy).');
        setStatusError(false);
      });
    return () => {
      cancelled = true;
    };
  }, [issueId, config, isOnline]);

  const sumHours = useMemo(
    () => rows.reduce((acc, r) => acc + (Number(r.hours) || 0), 0),
    [rows]
  );
  const sumRounded = Math.round(sumHours * 100) / 100;
  const matchesTotal = Math.abs(sumHours - totalHours) < SPLIT_SUM_EPSILON;

  const overWarnings = useMemo(() => {
    const perDay: Record<string, number> = {};
    for (const r of rows) {
      if (r.done || !r.date) continue;
      perDay[r.date] = (perDay[r.date] || 0) + (Number(r.hours) || 0);
    }
    return Object.keys(perDay)
      .filter(d => perDay[d] + (loggedByDay[d] || 0) > DAILY_TARGET_HOURS)
      .map(d => `${d}: ${(perDay[d] + (loggedByDay[d] || 0)).toFixed(2).replace(/\.00$/, '')}h`);
  }, [rows, loggedByDay]);

  const validationIssue = useMemo(() => {
    if (!rows.length) return 'Add rows or tap Suggest split.';
    const names = new Set<string>();
    for (const r of rows) {
      if (r.done) {
        names.add(r.subject.trim().toLowerCase());
        continue;
      }
      const cleanName = r.subject.trim();
      if (!cleanName) return 'Every row needs a subtask name.';
      const key = cleanName.toLowerCase();
      if (names.has(key)) return `Duplicate subtask name: "${cleanName}".`;
      names.add(key);
      const hrs = Number(r.hours);
      if (!(hrs > 0)) return `Enter hours > 0 for "${cleanName}".`;
      if (!/^\d{4}-\d{2}-\d{2}$/.test(r.date)) return `Invalid date for "${cleanName}".`;
      if (r.date > today) return `Future date not allowed for "${cleanName}".`;
    }
    if (!matchesTotal) return `Row total (${sumRounded}h) must equal ${totalHours}h.`;
    if (!rows.some(r => !r.done)) return 'All rows are already logged.';
    if (!activityId) return 'Select an activity type.';
    return null;
  }, [rows, today, matchesTotal, sumRounded, totalHours, activityId]);

  const hasLockedRows = rows.some(r => r.done || Boolean(r.subtaskId));

  const updateRow = (idx: number, patch: Partial<SplitTimeRow>) => {
    setRows(prev => prev.map((r, i) => (i === idx ? { ...r, ...patch } : r)));
  };

  const adjustHours = (idx: number, delta: number) => {
    setRows(prev =>
      prev.map((r, i) => {
        if (i !== idx || r.done) return r;
        const next = Math.max(SPLIT_HOURS_STEP, Math.round(((Number(r.hours) || 0) + delta) * 100) / 100);
        return { ...r, hours: String(next) };
      })
    );
  };

  const addRow = () => {
    if (rows.length >= SPLIT_MAX_ROWS) {
      setStatusNote(`Maximum ${SPLIT_MAX_ROWS} subtasks allowed.`);
      setStatusError(true);
      return;
    }
    const remaining = Math.max(SPLIT_HOURS_STEP, Math.round((totalHours - sumHours) * 100) / 100);
    setRows(prev => [
      ...prev,
      {
        subject: '',
        comment: '',
        hours: totalHours > sumHours ? String(remaining) : '1',
        date: defaultDate || today,
      },
    ]);
    setStatusNote('');
    setStatusError(false);
  };

  const handleSuggest = async () => {
    if (!config || config.mode !== 'server') {
      setStatusNote('Suggest split requires DevPilot Server Proxy mode.');
      setStatusError(true);
      return;
    }
    if (!prUrl.trim()) {
      setStatusNote('Enter a GitHub PR link to suggest subtasks.');
      setStatusError(true);
      return;
    }
    setSuggesting(true);
    setStatusNote('Generating split from PR…');
    setStatusError(false);
    try {
      const res = await RedmineClient.proposeSplitTime(config, {
        pr_url: prUrl.trim(),
        hours: totalHours,
        date: defaultDate || today,
      });
      setRows(
        (res.rows || []).slice(0, SPLIT_MAX_ROWS).map(r => ({
          subject: r.subject || '',
          comment: r.comment || '',
          description: r.description || '',
          acceptance_criteria: r.acceptance_criteria || '',
          steps_for_implementation: r.steps_for_implementation || '',
          hours: String(r.hours || SPLIT_HOURS_STEP),
          date: r.date || defaultDate || today,
        }))
      );
      setStatusNote(`Suggested ${res.rows?.length || 0} subtasks — review and edit before logging.`);
      setStatusError(false);
    } catch (err) {
      setStatusNote(err instanceof Error ? err.message : 'Failed to suggest split.');
      setStatusError(true);
    } finally {
      setSuggesting(false);
    }
  };

  const handleLogSplit = async () => {
    if (!config || config.mode !== 'server' || !activityId) {
      setStatusNote('Split time requires DevPilot Server Proxy mode.');
      setStatusError(true);
      return;
    }
    const pendingIndices: number[] = [];
    const payloadRows: Array<{
      subject: string;
      comment: string;
      description?: string;
      acceptance_criteria?: string;
      steps_for_implementation?: string;
      hours: number;
      date: string;
    }> = [];
    rows.forEach((r, idx) => {
      if (r.done) return;
      pendingIndices.push(idx);
      payloadRows.push({
        subject: r.subject.trim(),
        comment: r.comment.trim() || r.subject.trim(),
        description: r.description,
        acceptance_criteria: r.acceptance_criteria,
        steps_for_implementation: r.steps_for_implementation,
        hours: Number(r.hours),
        date: r.date,
      });
    });

    setSubmitting(true);
    setStatusNote('Creating subtasks & logging time…');
    setStatusError(false);
    try {
      const res = await RedmineClient.logSplitTime(config, {
        issue_id: issueId,
        activity_id: activityId,
        rows: payloadRows,
      });
      const results = res.results || [];
      let loggedCount = 0;
      let failedCount = 0;
      let eodWarnings = 0;

      setRows(prev => {
        const next = [...prev];
        pendingIndices.forEach((rowIdx, resIdx) => {
          const out = results[resIdx];
          if (!out) return;
          if (out.logged) {
            loggedCount += 1;
            if (out.eod_error) eodWarnings += 1;
            next[rowIdx] = {
              ...next[rowIdx],
              done: true,
              subtaskId: out.subtask_id,
              error: null,
              eodError: out.eod_error || null,
            };
          } else {
            failedCount += 1;
            next[rowIdx] = {
              ...next[rowIdx],
              done: false,
              subtaskId: out.subtask_id || next[rowIdx].subtaskId,
              error: out.error || 'Failed to log row',
            };
          }
        });
        return next;
      });

      if (failedCount === 0) {
        showToast(
          eodWarnings
            ? `Logged ${loggedCount} subtasks (${eodWarnings} EOD warning)`
            : `Created & logged ${loggedCount} subtasks`
        );
        onComplete(loggedCount, eodWarnings);
      } else {
        setStatusNote(
          `${loggedCount} logged, ${failedCount} failed — fix failed row(s) and retry (logged rows are locked).`
        );
        setStatusError(true);
      }
    } catch (err) {
      setStatusNote(err instanceof Error ? err.message : 'Split log request failed.');
      setStatusError(true);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View
      style={[
        styles.box,
        {
          backgroundColor: palette.surface2,
          borderColor: enabled ? palette.primary : palette.border,
        },
      ]}
    >
      <Pressable style={styles.toggleRow} onPress={() => onToggle(!enabled)}>
        <View
          style={[
            styles.checkbox,
            {
              backgroundColor: enabled ? palette.primary : 'transparent',
              borderColor: enabled ? palette.primaryInk : palette.borderStrong,
            },
          ]}
        >
          {enabled ? <AppIcon name="checkmark" size={14} color={GTA_MOBILE_COLORS.white} /> : null}
        </View>
        <Text style={[styles.toggleLabel, { color: palette.text }]}>
          Split into subtasks (hours &gt; 3)
        </Text>
      </Pressable>

      {enabled ? (
        <View style={styles.body}>
          <View style={styles.prRow}>
            <View style={{ flex: 1 }}>
              <FieldInput
                label="GitHub PR Link"
                value={prUrl}
                onChangeText={setPrUrl}
                placeholder="https://github.com/org/repo/pull/123"
                autoCapitalize="none"
              />
            </View>
            <Button
              label={suggesting ? '…' : 'Suggest split'}
              size="sm"
              variant="ghost"
              loading={suggesting}
              disabled={submitting || hasLockedRows}
              onPress={handleSuggest}
              style={{ alignSelf: 'flex-end' }}
            />
          </View>

          {rows.map((row, idx) => (
            <View
              key={`${idx}-${row.subtaskId || 'new'}`}
              style={[
                styles.rowCard,
                {
                  backgroundColor: palette.panel,
                  borderColor: row.done
                    ? palette.success
                    : row.error
                      ? palette.danger
                      : palette.border,
                },
              ]}
            >
              <View style={styles.rowHeader}>
                <Text style={{ color: palette.primaryInk, fontSize: 11, fontWeight: '800' }}>
                  ROW {idx + 1}
                  {row.subtaskId ? ` · #${row.subtaskId}` : ''}
                </Text>
                {row.done ? (
                  <Badge label={row.eodError ? 'Logged · EOD warn' : 'Logged'} tone={row.eodError ? 'warning' : 'success'} />
                ) : (
                  <Button
                    label="Remove"
                    size="sm"
                    variant="ghost"
                    disabled={Boolean(row.subtaskId) || submitting}
                    onPress={() => setRows(prev => prev.filter((_, i) => i !== idx))}
                  />
                )}
              </View>

              <FieldInput
                label="Subtask Name"
                value={row.subject}
                editable={!row.done && !row.subtaskId}
                onChangeText={v => updateRow(idx, { subject: v })}
                placeholder="e.g. Implement API integration"
              />

              <View style={styles.row2}>
                <View style={{ flex: 1 }}>
                  <FieldInput
                    label="Date"
                    value={row.date}
                    editable={!row.done}
                    onChangeText={v => updateRow(idx, { date: v })}
                    placeholder="YYYY-MM-DD"
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <FieldInput
                    label={`Hours (step ${SPLIT_HOURS_STEP})`}
                    value={row.hours}
                    editable={!row.done}
                    keyboardType="decimal-pad"
                    onChangeText={v => updateRow(idx, { hours: v })}
                  />
                  {!row.done ? (
                    <View style={styles.stepRow}>
                      <Pressable
                        onPress={() => adjustHours(idx, -SPLIT_HOURS_STEP)}
                        style={[styles.stepBtn, { borderColor: palette.border }]}
                      >
                        <Text style={{ color: palette.text, fontWeight: '800', fontSize: 12 }}>−0.25</Text>
                      </Pressable>
                      <Pressable
                        onPress={() => adjustHours(idx, SPLIT_HOURS_STEP)}
                        style={[styles.stepBtn, { borderColor: palette.border }]}
                      >
                        <Text style={{ color: palette.text, fontWeight: '800', fontSize: 12 }}>+0.25</Text>
                      </Pressable>
                    </View>
                  ) : null}
                </View>
              </View>

              <FieldInput
                label="Comment"
                value={row.comment}
                editable={!row.done}
                onChangeText={v => updateRow(idx, { comment: v })}
                placeholder="Work done on this subtask"
              />

              {row.error ? (
                <Text style={{ color: palette.danger, fontSize: 11.5 }}>{row.error}</Text>
              ) : null}
              {row.eodError ? (
                <Text style={{ color: palette.warning, fontSize: 11.5 }}>EOD warning: {row.eodError}</Text>
              ) : null}
            </View>
          ))}

          <View style={styles.footRow}>
            <Button
              label="+ Add row"
              size="sm"
              variant="ghost"
              disabled={submitting || rows.length >= SPLIT_MAX_ROWS}
              onPress={addRow}
            />
            <Text
              style={{
                color: matchesTotal ? palette.success : palette.danger,
                fontWeight: '800',
                fontSize: 12.5,
              }}
            >
              Total: {sumRounded}h / {totalHours}h
            </Text>
          </View>

          {overWarnings.length > 0 ? (
            <Text style={{ color: palette.warning, fontSize: 12 }}>
              Heads up (over 8h): {overWarnings.join(', ')}
            </Text>
          ) : null}

          {statusNote ? (
            <Text style={{ color: statusError ? palette.danger : palette.textMuted, fontSize: 12 }}>
              {statusNote}
            </Text>
          ) : null}

          {validationIssue && rows.length > 0 ? (
            <Text style={{ color: palette.warning, fontSize: 11.5 }}>{validationIssue}</Text>
          ) : null}

          <Button
            label={submitting ? 'Logging subtasks…' : 'Create subtasks & log time'}
            loading={submitting}
            disabled={submitting || Boolean(validationIssue) || !isOnline || config?.mode !== 'server'}
            onPress={handleLogSplit}
          />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    borderWidth: 1.5,
    borderRadius: RADII.xs,
    padding: SPACING.md,
    gap: SPACING.sm,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  checkbox: {
    width: 20,
    height: 20,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toggleLabel: {
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 0.4,
    textTransform: 'uppercase',
  },
  body: {
    gap: SPACING.md,
    marginTop: 6,
  },
  prRow: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'flex-end',
  },
  rowCard: {
    borderWidth: 1.5,
    padding: SPACING.sm,
    gap: 8,
  },
  rowHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  row2: {
    flexDirection: 'row',
    gap: 8,
  },
  stepRow: {
    flexDirection: 'row',
    gap: 6,
    marginTop: 4,
  },
  stepBtn: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 4,
    borderWidth: 1,
  },
  footRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
});
