import React, { useState, useEffect } from 'react';
import { Plus, Trash2, Edit2, Check, X, Settings } from 'lucide-react';
import { AlertRule, AlertsConfig, GlobalSettings } from '../types';
import { apiService } from '../services/apiService';

interface AlertsProps {
  config: AlertsConfig;
}

const Alerts: React.FC<AlertsProps> = ({ config }) => {
  const [rules, setRules] = useState<AlertRule[]>([]);
  const [showSettings, setShowSettings] = useState(false);
  const [settings, setSettings] = useState<GlobalSettings>({
      report_recipients: '',
      smtp_host: '',
      smtp_port: '',
      smtp_user: '',
      smtp_password: '',
      slack_webhook: ''
  });

  useEffect(() => {
    loadRules();
    loadSettings();
  }, []);

  const loadRules = async () => {
    try {
      const data = await apiService.getAlerts();
      setRules(data);
    } catch (e) {
      console.error("Failed to load alerts", e);
    }
  };

  const loadSettings = async () => {
      try {
          const data = await apiService.getSettings();
          setSettings(data);
      } catch (e) {
          console.error("Failed to load settings", e);
      }
  };

  const saveChannelSettings = async () => {
      try {
          await apiService.saveSettings(settings);
          setShowSettings(false);
      } catch (e) {
          console.error("Failed to save settings", e);
      }
  };

  // Editing State
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editFormData, setEditFormData] = useState<AlertRule | null>(null);
  const [isNewRule, setIsNewRule] = useState<boolean>(false);

  const toggleRule = async (id: string) => {
    try {
      await apiService.toggleAlert(id);
      setRules(rules.map(r => r.id === id ? { ...r, enabled: !r.enabled } : r));
    } catch (e) {
      console.error("Failed to toggle rule", e);
    }
  };

  const deleteRule = async (id: string) => {
    try {
      await apiService.deleteAlert(id);
      setRules(rules.filter(r => r.id !== id));
      if (editingId === id) {
        setEditingId(null);
        setEditFormData(null);
        setIsNewRule(false);
      }
    } catch (e) {
      console.error("Failed to delete rule", e);
    }
  };

  const addNewRule = () => {
    const defaultMetric = config.metrics[0]?.value || 'error_rate';
    const defaultChannel = config.channels[0]?.id ? [config.channels[0].id] : [];

    const newRule: AlertRule = {
      id: 'temp_id', // Placeholder
      name: 'New Alert Rule',
      metric: defaultMetric,
      threshold: 10,
      condition: '>',
      enabled: true,
      channels: defaultChannel
    };
    // Don't add to state yet, just open form
    setEditingId('temp_id');
    setEditFormData(newRule);
    setIsNewRule(true);
  };

  const startEditing = (rule: AlertRule) => {
    setEditingId(rule.id);
    setEditFormData({ ...rule });
    setIsNewRule(false);
  };

  const cancelEditing = () => {
    setEditingId(null);
    setEditFormData(null);
    setIsNewRule(false);
  };

  const saveEditing = async () => {
    if (editFormData) {
      try {
        if (isNewRule) {
           const created = await apiService.createAlert(editFormData);
           setRules([...rules, created]);
        } else {
           const updated = await apiService.updateAlert(editFormData.id, editFormData);
           setRules(rules.map(r => r.id === updated.id ? updated : r));
        }
        setEditingId(null);
        setEditFormData(null);
        setIsNewRule(false);
      } catch (e) {
        console.error("Failed to save rule", e);
      }
    }
  };

  const updateForm = (field: keyof AlertRule, value: any) => {
    if (editFormData) {
      setEditFormData({ ...editFormData, [field]: value });
    }
  };

  const toggleChannel = (channelId: string) => {
    if (editFormData) {
      const current = editFormData.channels;
      const updated = current.includes(channelId)
        ? current.filter(c => c !== channelId)
        : [...current, channelId];
      updateForm('channels', updated);
    }
  };

  const displayRules = isNewRule && editFormData ? [editFormData, ...rules] : rules;

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-xl font-bold text-gray-900">Alert Configuration</h2>
          <p className="text-sm text-gray-500">Manage monitoring thresholds and notifications.</p>
        </div>
        <div className="flex gap-2">
            <button 
            onClick={() => setShowSettings(true)}
            className="flex items-center gap-2 bg-white border border-gray-300 text-gray-700 hover:bg-gray-50 px-4 py-2 rounded-lg font-medium transition-colors shadow-sm cursor-pointer"
            >
            <Settings className="w-4 h-4" />
            Channel Settings
            </button>
            <button 
            onClick={addNewRule}
            disabled={editingId !== null}
            className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-300 text-white px-4 py-2 rounded-lg font-medium transition-colors shadow-sm cursor-pointer"
            >
            <Plus className="w-4 h-4" />
            Create Alert Rule
            </button>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-gray-50 border-b border-gray-200 text-gray-500 font-medium">
              <tr>
                <th className="px-6 py-4 w-1/4">Rule Name</th>
                <th className="px-6 py-4 w-1/3">Condition (Metric & Threshold)</th>
                <th className="px-6 py-4">Channels</th>
                <th className="px-6 py-4">Status</th>
                <th className="px-6 py-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {displayRules.map((rule) => {
                const isEditing = editingId === rule.id;

                return (
                  <tr key={rule.id} className={isEditing ? "bg-blue-50/30" : "hover:bg-gray-50/50 transition-colors"}>
                    {/* Name Column */}
                    <td className="px-6 py-4 align-top">
                      {isEditing ? (
                        <div className="space-y-2">
                          <input 
                            type="text" 
                            className="w-full border border-gray-300 rounded px-2 py-1 text-sm focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                            value={editFormData?.name}
                            onChange={(e) => updateForm('name', e.target.value)}
                            placeholder="Rule Name"
                          />
                        </div>
                      ) : (
                        <div>
                          <div className="font-medium text-gray-900">{rule.name}</div>
                          <div className="text-xs text-gray-500 mt-1 capitalize">{rule.metric.replace('_', ' ')}</div>
                        </div>
                      )}
                    </td>

                    {/* Condition Column */}
                    <td className="px-6 py-4 align-top">
                      {isEditing ? (
                        <div className="flex flex-col gap-2">
                          <select 
                            className="w-full border border-gray-300 rounded px-2 py-1 text-sm bg-white"
                            value={editFormData?.metric}
                            onChange={(e) => updateForm('metric', e.target.value)}
                          >
                            {config.metrics.map(opt => (
                              <option key={opt.value} value={opt.value}>{opt.label}</option>
                            ))}
                          </select>
                          <div className="flex gap-2">
                            <select 
                              className="border border-gray-300 rounded px-2 py-1 text-sm bg-white"
                              value={editFormData?.condition}
                              onChange={(e) => updateForm('condition', e.target.value as any)}
                            >
                              <option value=">">Greater than (&gt;)</option>
                              <option value="<">Less than (&lt;)</option>
                            </select>
                            <input 
                              type="number" 
                              className="w-24 border border-gray-300 rounded px-2 py-1 text-sm"
                              value={editFormData?.threshold}
                              onChange={(e) => updateForm('threshold', Number(e.target.value))}
                            />
                            <select
                              className="border border-gray-300 rounded px-2 py-1 text-sm bg-white capitalize"
                              value={editFormData?.severity || 'warning'}
                              onChange={(e) => updateForm('severity', e.target.value)}
                            >
                              <option value="warning">Warning</option>
                              <option value="critical">Critical</option>
                            </select>
                          </div>
                        </div>
                      ) : (
                        <div className="flex flex-col gap-1">
                         <span className="inline-flex items-center px-2.5 py-1 rounded-md bg-blue-50 text-blue-700 font-mono text-xs border border-blue-100">
                          {rule.metric.replace('_', ' ')} {rule.condition} {rule.threshold}
                        </span>
                        <span className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-medium w-fit uppercase ${
                          rule.severity === 'critical' ? 'bg-red-100 text-red-800' : 'bg-yellow-100 text-yellow-800'
                        }`}>
                          {rule.severity || 'warning'}
                        </span>
                        </div>
                      )}
                    </td>

                    {/* Channels Column */}
                    <td className="px-6 py-4 align-top">
                      {isEditing ? (
                        <div className="flex gap-2">
                          {config.channels.map(channel => {
                            const Icon = channel.icon;
                            const isActive = editFormData?.channels.includes(channel.id);
                            return (
                              <button 
                                key={channel.id}
                                type="button"
                                onClick={() => toggleChannel(channel.id)}
                                className={`p-1.5 rounded border ${isActive ? channel.activeColor : channel.inactiveColor}`}
                                title={`Toggle ${channel.label}`}
                              >
                                <Icon className="w-4 h-4" />
                              </button>
                            );
                          })}
                        </div>
                      ) : (
                        <div className="flex items-center gap-2">
                          {config.channels.map(channel => {
                            if (!rule.channels.includes(channel.id)) return null;
                            const Icon = channel.icon;
                            return (
                              <div key={channel.id} className={`p-1.5 rounded border ${channel.iconColor}`} title={channel.label}>
                                <Icon className="w-3 h-3" />
                              </div>
                            );
                          })}
                          {rule.channels.length === 0 && <span className="text-gray-400 text-xs italic">None</span>}
                        </div>
                      )}
                    </td>

                    {/* Status Column */}
                    <td className="px-6 py-4 align-middle">
                       <button 
                        onClick={() => !isEditing && toggleRule(rule.id)}
                        disabled={isEditing}
                        className={`relative inline-flex h-6 w-11 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${rule.enabled ? 'bg-green-500' : 'bg-gray-200'} ${isEditing ? 'opacity-50 cursor-not-allowed' : ''}`}
                      >
                        <span className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${rule.enabled ? 'translate-x-5' : 'translate-x-0'}`} />
                      </button>
                    </td>

                    {/* Actions Column */}
                    <td className="px-6 py-4 text-right align-middle">
                      {isEditing ? (
                        <div className="flex items-center justify-end gap-2">
                          <button 
                            onClick={saveEditing}
                            className="p-1.5 bg-green-100 text-green-700 rounded hover:bg-green-200 transition-colors"
                            title="Save"
                          >
                            <Check className="w-4 h-4" />
                          </button>
                          <button 
                            onClick={cancelEditing}
                            className="p-1.5 bg-gray-100 text-gray-600 rounded hover:bg-gray-200 transition-colors"
                            title="Cancel"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center justify-end gap-2">
                          <button 
                            onClick={() => startEditing(rule)}
                            disabled={editingId !== null}
                            className="text-gray-400 hover:text-blue-600 transition-colors p-2 hover:bg-blue-50 rounded-lg disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-gray-400"
                            title="Edit"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button 
                            onClick={() => deleteRule(rule.id)}
                            disabled={editingId !== null}
                            className="text-gray-400 hover:text-red-500 transition-colors p-2 hover:bg-red-50 rounded-lg disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-gray-400"
                            title="Delete"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
              {displayRules.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-6 py-8 text-center text-gray-500">
                    No alert rules configured. Click "Create Alert Rule" to add one.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {showSettings && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-xl shadow-2xl w-full max-w-lg">
                <div className="p-6 border-b border-gray-200 flex justify-between items-center">
                    <h3 className="text-xl font-bold text-gray-900">Notification Channels</h3>
                    <button onClick={() => setShowSettings(false)} className="text-gray-400 hover:text-gray-600"><X className="w-6 h-6" /></button>
                </div>
                <div className="p-6 space-y-4">
                    <div>
                        <h4 className="font-semibold text-gray-800 mb-2">Email (SMTP)</h4>
                        <div className="grid gap-3">
                            <input 
                                type="text" placeholder="SMTP Host (e.g. smtp.gmail.com)" 
                                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                                value={settings.smtp_host || ''}
                                onChange={e => setSettings({...settings, smtp_host: e.target.value})}
                            />
                            <div className="flex gap-3">
                                <input 
                                    type="text" placeholder="Port (e.g. 587)" 
                                    className="w-1/3 border border-gray-300 rounded-lg px-3 py-2 text-sm"
                                    value={settings.smtp_port || ''}
                                    onChange={e => setSettings({...settings, smtp_port: e.target.value})}
                                />
                                <input 
                                    type="text" placeholder="Username / Email" 
                                    className="w-2/3 border border-gray-300 rounded-lg px-3 py-2 text-sm"
                                    value={settings.smtp_user || ''}
                                    onChange={e => setSettings({...settings, smtp_user: e.target.value})}
                                />
                            </div>
                            <input 
                                type="password" placeholder="Password / App Password" 
                                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                                value={settings.smtp_password || ''}
                                onChange={e => setSettings({...settings, smtp_password: e.target.value})}
                            />
                        </div>
                    </div>
                    <div>
                        <h4 className="font-semibold text-gray-800 mb-2">Slack</h4>
                        <input 
                            type="text" placeholder="Webhook URL (https://hooks.slack.com/...)" 
                            className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                            value={settings.slack_webhook || ''}
                            onChange={e => setSettings({...settings, slack_webhook: e.target.value})}
                        />
                    </div>
                </div>
                <div className="p-4 border-t border-gray-200 bg-gray-50 rounded-b-xl flex justify-end gap-2">
                    <button onClick={() => setShowSettings(false)} className="px-4 py-2 text-gray-600 hover:bg-gray-100 rounded-lg text-sm font-medium">Cancel</button>
                    <button onClick={saveChannelSettings} className="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700">Save Configuration</button>
                </div>
            </div>
        </div>
      )}
    </div>
  );
};

export default Alerts;
