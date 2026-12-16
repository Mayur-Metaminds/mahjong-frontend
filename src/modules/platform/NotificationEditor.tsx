import { useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { Badge, Button, Card, Input } from '@/components';
import {
  platformApi,
  type Channel,
  type NotificationConfig,
  type NotificationRule,
  type NotificationSettings,
} from './platformApi';

const settingLabels = {
  notificationsEnabled: 'Notifications',
  emailEnabled: 'Email',
  smsEnabled: 'SMS',
  whatsappEnabled: 'WhatsApp',
} satisfies Record<keyof NotificationSettings, string>;
const settingKeys = Object.keys(
  settingLabels,
) as (keyof NotificationSettings)[];
const channels = [
  ['email', 'Email'],
  ['sms', 'SMS'],
  ['whatsapp', 'WhatsApp'],
] as const;
const commonEvents = [
  'booking.confirmed',
  'booking.failed',
  'booking.cancelled',
  'food_order.bill',
  'payment.paid',
  'payment.failed',
  'event.booked',
];
const eventPattern = /^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)+$/;
type RuleRow = NotificationRule & { rowId: number };

export function NotificationEditor({
  orgId,
  storeId,
  config,
  disabled = false,
}: {
  orgId: string;
  storeId?: string;
  config: NotificationConfig;
  disabled?: boolean;
}) {
  const ownRules = storeId ? (config.override?.rules ?? []) : config.rules;
  const [usingDefault, setUsingDefault] = useState(
    !!storeId && config.source === 'org_default',
  );
  const [settings, setSettings] = useState<Partial<NotificationSettings>>(
    () => {
      if (storeId) return config.override?.settings ?? {};
      return {
        notificationsEnabled: config.notificationsEnabled,
        emailEnabled: config.emailEnabled,
        smsEnabled: config.smsEnabled,
        whatsappEnabled: config.whatsappEnabled,
      };
    },
  );
  const [rules, setRules] = useState<RuleRow[]>(() =>
    ownRules.map((rule, rowId) => ({ ...rule, rowId })),
  );
  const sequence = useRef(ownRules.length);
  const [save, saving] = platformApi.useSetPlatformNotificationsMutation();
  const [error, setError] = useState('');
  const locked = disabled || saving.isLoading;
  const inherited = storeId
    ? config.rules.filter(
        (rule) =>
          !config.override?.rules.some(
            (override) => override.eventKey === rule.eventKey,
          ),
      )
    : [];

  function changeRule(rowId: number, patch: Partial<NotificationRule>) {
    setRules((current) =>
      current.map((row) => (row.rowId === rowId ? { ...row, ...patch } : row)),
    );
  }

  function submit() {
    setError('');
    const overrides = rules.map(({ eventKey, enabled, channels }) => ({
      eventKey: eventKey.trim(),
      enabled,
      channels,
    }));
    const inherit =
      !!storeId &&
      (usingDefault ||
        (!Object.values(settings).some((value) => value !== undefined) &&
          !overrides.length));
    if (
      !inherit &&
      (overrides.some(({ eventKey }) => !eventPattern.test(eventKey)) ||
        new Set(overrides.map(({ eventKey }) => eventKey)).size !==
          overrides.length)
    ) {
      setError(
        'Enter a unique event key such as booking.confirmed for each rule.',
      );
      return;
    }
    void save({
      orgId,
      storeId,
      data: inherit
        ? { inheritOrgDefault: true }
        : { settings, rules: overrides },
    })
      .unwrap()
      .then(() =>
        toast.success(
          inherit
            ? 'Organization defaults restored'
            : 'Notification settings saved',
        ),
      )
      .catch((failure: { message?: string }) =>
        setError(failure.message ?? 'Could not save notification settings'),
      );
  }

  return (
    <Card className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="typo-h3">
          {storeId
            ? 'Store notifications'
            : 'Organization notification defaults'}
        </h2>
        {storeId && (
          <Badge tone={config.source === 'org_default' ? 'neutral' : 'accent'}>
            {config.source === 'org_default'
              ? 'Inherits organization defaults'
              : 'Store overrides active'}
          </Badge>
        )}
      </div>
      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        {storeId && (
          <label className="flex items-center gap-2 text-sm font-medium">
            <input
              type="checkbox"
              checked={usingDefault}
              disabled={locked}
              onChange={(event) => setUsingDefault(event.target.checked)}
            />
            Use organization defaults
          </label>
        )}
        {usingDefault && config.source === 'org_default' && (
          <div className="flex flex-wrap gap-2">
            {settingKeys.map((key) => (
              <Badge key={key} tone={config[key] ? 'success' : 'neutral'}>
                {settingLabels[key]} {config[key] ? 'on' : 'off'}
              </Badge>
            ))}
          </div>
        )}
        {!usingDefault && (
          <>
            <div className="grid gap-3 sm:grid-cols-2">
              {settingKeys.map((key) => (
                <label
                  key={key}
                  className="flex flex-wrap items-center gap-2 rounded-lg border border-[var(--border-default)] p-2 text-sm"
                >
                  {storeId ? (
                    <>
                      {settingLabels[key]}
                      <select
                        aria-label={settingLabels[key]}
                        value={
                          settings[key] === undefined
                            ? 'inherit'
                            : settings[key]
                              ? 'on'
                              : 'off'
                        }
                        className="ml-auto rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] p-1.5"
                        disabled={locked}
                        onChange={(event) =>
                          setSettings((current) => ({
                            ...current,
                            [key]:
                              event.target.value === 'inherit'
                                ? undefined
                                : event.target.value === 'on',
                          }))
                        }
                      >
                        <option value="inherit">Inherit</option>
                        <option value="on">On</option>
                        <option value="off">Off</option>
                      </select>
                    </>
                  ) : (
                    <>
                      <input
                        type="checkbox"
                        checked={settings[key] ?? false}
                        disabled={locked}
                        onChange={(event) =>
                          setSettings((current) => ({
                            ...current,
                            [key]: event.target.checked,
                          }))
                        }
                      />
                      {settingLabels[key]}
                    </>
                  )}
                </label>
              ))}
            </div>
            <div className="space-y-2">
              <h3 className="typo-label">
                {storeId ? 'Store event overrides' : 'Event rules'}
              </h3>
              {inherited.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {inherited.map(({ eventKey }) => (
                    <Button
                      key={eventKey}
                      type="button"
                      size="sm"
                      variant="secondary"
                      disabled={
                        locked || rules.some((row) => row.eventKey === eventKey)
                      }
                      onClick={() => {
                        const rule = inherited.find(
                          (item) => item.eventKey === eventKey,
                        );
                        if (rule) {
                          const rowId = sequence.current++;
                          setRules((current) => [
                            ...current,
                            { ...rule, rowId },
                          ]);
                        }
                      }}
                    >
                      Override {eventKey}
                    </Button>
                  ))}
                </div>
              )}
              <datalist id="notification-event-keys">
                {commonEvents.map((event) => (
                  <option key={event} value={event} />
                ))}
              </datalist>
              {rules.map((rule) => (
                <div
                  key={rule.rowId}
                  className="grid gap-2 rounded-lg border border-[var(--border-default)] p-2 lg:grid-cols-[minmax(10rem,1fr)_auto]"
                >
                  <Input
                    aria-label="Event key"
                    list="notification-event-keys"
                    placeholder="booking.confirmed"
                    value={rule.eventKey}
                    disabled={locked}
                    maxLength={64}
                    onChange={(event) =>
                      changeRule(rule.rowId, { eventKey: event.target.value })
                    }
                  />
                  <div className="flex flex-wrap items-center gap-3 text-xs">
                    <label className="flex items-center gap-1">
                      <input
                        type="checkbox"
                        checked={rule.enabled}
                        disabled={locked}
                        onChange={(event) =>
                          changeRule(rule.rowId, {
                            enabled: event.target.checked,
                          })
                        }
                      />{' '}
                      Enabled
                    </label>
                    {channels.map(([channel, label]) => (
                      <label key={channel} className="flex items-center gap-1">
                        <input
                          type="checkbox"
                          checked={rule.channels.includes(channel)}
                          disabled={locked}
                          onChange={(event) => {
                            const selected: Channel[] = event.target.checked
                              ? [...rule.channels, channel]
                              : rule.channels.filter(
                                  (entry) => entry !== channel,
                                );
                            changeRule(rule.rowId, { channels: selected });
                          }}
                        />{' '}
                        {label}
                      </label>
                    ))}
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      disabled={locked}
                      onClick={() =>
                        setRules((current) =>
                          current.filter((row) => row.rowId !== rule.rowId),
                        )
                      }
                    >
                      {storeId ? 'Inherit event' : 'Remove'}
                    </Button>
                  </div>
                </div>
              ))}
              <Button
                type="button"
                size="sm"
                variant="secondary"
                disabled={locked || rules.length >= 100}
                onClick={() => {
                  const rowId = sequence.current++;
                  setRules((current) => [
                    ...current,
                    { rowId, eventKey: '', enabled: true, channels: [] },
                  ]);
                }}
              >
                Add event rule
              </Button>
            </div>
          </>
        )}
        {error && (
          <p role="alert" className="text-[var(--color-danger)]">
            {error}
          </p>
        )}
        <Button
          type="submit"
          disabled={locked || (usingDefault && config.source === 'org_default')}
        >
          {saving.isLoading ? 'Saving…' : 'Save notification settings'}
        </Button>
      </form>
    </Card>
  );
}
