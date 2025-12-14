import React, { useState, useEffect } from 'react';
import { 
  FileText, Calendar, Download, Mail, CheckCircle2, 
  History, Loader2
} from 'lucide-react';
import { ArchivedReport } from '../types';
import { apiService } from '../services/apiService';

const Reports: React.FC = () => {
  const [reports, setReports] = useState<ArchivedReport[]>([]);
  const [email, setEmail] = useState('admin@mlops-sentinel.com');
  const [fullSettings, setFullSettings] = useState<any>({});

  useEffect(() => {
    // Load settings
    apiService.getSettings()
      .then(data => {
          setEmail(data.report_recipients);
          setFullSettings(data);
      })
      .catch(err => console.error("Failed to load settings", err));

    apiService.getReports()
      .then(setReports)
      .catch(err => console.error("Failed to load reports", err));
  }, []);

  const [scheduleEnabled, setScheduleEnabled] = useState(true);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const handleSaveRecipients = async () => {
    try {
        await apiService.saveSettings({ ...fullSettings, report_recipients: email });
        setSaved(true);
        setTimeout(() => setSaved(false), 2000);
    } catch (e) {
        console.error("Failed to save settings", e);
    }
  };

  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      const data = await apiService.getReports();
      setReports(data);
    } catch (e) {
      console.error("Failed to refresh reports", e);
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleDownload = async (report: ArchivedReport) => {
    setDownloadingId(report.id);
    try {
        // In a real app, we might fetch a blob or just redirect.
        // Since we have a direct download URL, we can use window.open or an anchor tag.
        // But to handle auth headers if needed, fetch is better.
        // Here we just simulate the download via the browser.
        const url = apiService.getReportDownloadUrl(report.id);
        
        // Trigger download
        const a = document.createElement('a');
        a.href = url;
        a.download = `${report.id}_${report.name.replace(/\s+/g, '_')}.pdf`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        
    } catch (e) {
        console.error("Download failed", e);
    } finally {
        setDownloadingId(null);
    }
  };

  const handleGenerate = async (type: string) => {
      try {
          const newReport = await apiService.generateReport(type);
          setReports(prev => [newReport, ...prev]);
      } catch (e) {
          console.error("Generation failed", e);
      }
  };

  return (
    <div className="space-y-6">

      {/* Automatic Scheduling Section */}
      <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm">
        <div className="flex items-center gap-3 mb-4">
          <div className="p-2 bg-blue-100 rounded-lg text-blue-600">
            <Calendar className="w-5 h-5" />
          </div>
          <h3 className="text-lg font-semibold text-gray-900">Scheduled Reporting</h3>
        </div>

        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex flex-col">
              <span className="text-sm font-medium text-gray-700">Weekly Executive Summary</span>
              <span className="text-xs text-gray-500">Sent every Monday at 09:00 AM UTC</span>
            </div>
            <div className="flex items-center gap-4">
                <button 
                    onClick={() => handleGenerate('Weekly')}
                    className="text-sm text-blue-600 hover:underline"
                >
                    Generate Now
                </button>
                <button 
                onClick={() => setScheduleEnabled(!scheduleEnabled)}
                className={`relative inline-flex h-6 w-11 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${scheduleEnabled ? 'bg-green-500' : 'bg-gray-200'}`}
                >
                <span className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${scheduleEnabled ? 'translate-x-5' : 'translate-x-0'}`} />
                </button>
            </div>
          </div>

          <div className="pt-4 border-t border-gray-100">
            <label className="block text-sm font-medium text-gray-700 mb-2">Recipients</label>
            <div className="flex gap-2 max-w-md">
              <div className="relative flex-1">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                <input 
                  type="email" 
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full pl-10 pr-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-blue-500 focus:border-blue-500 bg-gray-50"
                />
              </div>
              <button 
                onClick={handleSaveRecipients}
                className={`px-4 py-2 text-sm font-medium rounded-lg transition-colors ${
                  saved ? 'bg-green-600 text-white' : 'bg-slate-900 text-white hover:bg-slate-800'
                }`}
              >
                {saved ? 'Saved!' : 'Save'}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Report Archive */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="p-6 border-b border-gray-200 flex justify-between items-center">
          <div className="flex items-center gap-3">
             <History className="w-5 h-5 text-gray-500" />
             <h3 className="text-lg font-semibold text-gray-900">Report Archive</h3>
          </div>
          <button 
            onClick={handleRefresh}
            disabled={isRefreshing}
            className="flex items-center gap-2 text-sm text-blue-600 hover:text-blue-800 font-medium disabled:opacity-50"
          >
            {isRefreshing && <Loader2 className="w-4 h-4 animate-spin" />}
            Refresh History
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-gray-50 text-gray-500 font-medium">
              <tr>
                <th className="px-6 py-3">Report Name</th>
                <th className="px-6 py-3">Type</th>
                <th className="px-6 py-3">Date Generated</th>
                <th className="px-6 py-3">Size</th>
                <th className="px-6 py-3">Status</th>
                <th className="px-6 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {reports.map((report) => (
                <tr key={report.id} className="hover:bg-gray-50/50">
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3">
                      <div className="p-2 bg-red-50 rounded text-red-600">
                        <FileText className="w-4 h-4" />
                      </div>
                      <span className="font-medium text-gray-900">{report.name}</span>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <span className={`inline-flex items-center px-2 py-1 rounded text-xs font-medium border ${
                      report.type === 'Weekly' ? 'bg-blue-50 text-blue-700 border-blue-100' :
                      report.type === 'Daily' ? 'bg-gray-100 text-gray-600 border-gray-200' :
                      'bg-purple-50 text-purple-700 border-purple-100'
                    }`}>
                      {report.type}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-gray-500">{report.date}</td>
                  <td className="px-6 py-4 text-gray-500 font-mono text-xs">{report.size}</td>
                  <td className="px-6 py-4">
                     <span className="flex items-center gap-1 text-green-600 text-xs font-medium">
                       <CheckCircle2 className="w-3 h-3" />
                       {report.status}
                     </span>
                  </td>
                  <td className="px-6 py-4 text-right">
                    <button 
                      onClick={() => handleDownload(report)}
                      disabled={downloadingId === report.id}
                      className="text-gray-400 hover:text-gray-600 transition-colors cursor-pointer disabled:opacity-50"
                      title="Download PDF Report"
                    >
                      {downloadingId === report.id ? (
                        <Loader2 className="w-4 h-4 animate-spin text-blue-500" />
                      ) : (
                        <Download className="w-4 h-4" />
                      )}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default Reports;
