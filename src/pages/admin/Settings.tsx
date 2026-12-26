import { getServerTime } from '@/lib/time';
import React, { useState, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import ExcelJS from 'exceljs';
import { FileSpreadsheet, CheckCircle2, XCircle, RefreshCw, AlertCircle, ExternalLink, Database, ShieldCheck, Trash2, Smartphone } from "lucide-react";
import { format } from 'date-fns';
import {
  GeneratedPwaIcons,
  computeShortName,
  emitBrandingUpdated,
  generateBrandingAssetsFromImage,
  syncDocumentBranding,
} from '@/lib/branding';

export default function AdminSettings() {
  const [searchParams, setSearchParams] = useSearchParams();
  const currentTab = searchParams.get("tab") || "general";

  const handleTabChange = (value: string) => {
    setSearchParams({ tab: value });
  };

  // State for General Settings
  const [generalSettings, setGeneralSettings] = useState({
    appName: "Absensi Digital",
    appLogo: "",
    companyName: "Puskesmas Sehat",
    headName: "Dr. Budi Santoso",
    email: "info@puskesmas.com",
    address: "Jl. Kesehatan No. 1",
    mainLocation: "-7.250445, 112.768845"
  });
  const [isSavingGeneral, setIsSavingGeneral] = useState(false);
  const [isProcessingLogo, setIsProcessingLogo] = useState(false);
  const [pendingPwaIcons, setPendingPwaIcons] = useState<GeneratedPwaIcons | null>(null);
  const [logoCleared, setLogoCleared] = useState(false);
  const [brandingVersion, setBrandingVersion] = useState<string | undefined>(undefined);

  // State for Absensi Settings
  const [absensiSettings, setAbsensiSettings] = useState({
    tolerance: "15",
    enableCountdown: true,
    enableEarlyCheckout: true
  });
  const [isSavingAbsensi, setIsSavingAbsensi] = useState(false);

  // State for Leave Settings
  const [leaveSettings, setLeaveSettings] = useState({
    autoApprove: "0"
  });
  const [isSavingLeave, setIsSavingLeave] = useState(false);

  // State for Location Settings
  const [locations, setLocations] = useState<{ id: string; desa: string; kecamatan: string; kabupaten: string; coordinates: string; radius: number }[]>([]);
  const [isSavingLocations, setIsSavingLocations] = useState(false);

  // State for Spreadsheet Diagnostic
  const [spreadsheetStatus, setSpreadsheetStatus] = useState<{
    connected?: boolean;
    message?: string;
    error?: string;
    spreadsheetTitle?: string;
    spreadsheetId?: string;
    clientEmail?: string;
    sheetCount?: number;
    sheets?: string[];
    sheetStats?: Record<string, { title: string; rowCount: number }>;
    envCheck?: {
      hasSpreadsheetId: boolean;
      spreadsheetIdPreview: string | null;
      hasClientEmail: boolean;
      clientEmailPreview: string | null;
      hasPrivateKey: boolean;
      privateKeyLength: number;
      privateKeyValidPEM: boolean;
      isVercel: boolean;
    };
  } | null>(null);
  const [isLoadingSpreadsheet, setIsLoadingSpreadsheet] = useState(false);
  const [isTestingSpreadsheet, setIsTestingSpreadsheet] = useState(false);

  const fetchSpreadsheetStatus = async (testFresh = false) => {
    if (testFresh) setIsTestingSpreadsheet(true);
    else setIsLoadingSpreadsheet(true);
    try {
      const endpoint = testFresh ? '/api/spreadsheet-status?test=true' : '/api/spreadsheet-status';
      const res = await fetch(endpoint);
      const data = await res.json();
      setSpreadsheetStatus(data);
      if (testFresh) {
        if (data.connected) {
          toast.success("Berhasil terhubung ke Google Spreadsheet!");
        } else {
          toast.error(data.message || "Gagal terhubung ke Google Spreadsheet");
        }
      }
    } catch (err) {
      console.error('Failed to fetch spreadsheet status:', err);
      if (testFresh) toast.error("Gagal menghubungi server untuk cek spreadsheet");
    } finally {
      setIsLoadingSpreadsheet(false);
      setIsTestingSpreadsheet(false);
    }
  };

  // Load from API on mount
  useEffect(() => {
    const fetchSettings = async () => {
      try {
        const response = await fetch('/api/settings');
        if (response.ok) {
          const data = await response.json();
          if (data.generalSettings) setGeneralSettings(prev => ({ ...prev, ...data.generalSettings }));
          if (data.brandingVersion) setBrandingVersion(data.brandingVersion);
          if (data.absensiSettings) setAbsensiSettings(prev => ({ ...prev, ...data.absensiSettings }));
          if (data.leaveSettings) setLeaveSettings(prev => ({ ...prev, ...data.leaveSettings }));
        }
        
        const locResponse = await fetch('/api/locations');
        if (locResponse.ok) {
          const locData = await locResponse.json();
          setLocations(locData);
        }
      } catch (error) {
        console.error('Failed to fetch settings:', error);
        // Fallback to local storage
        const savedGeneral = localStorage.getItem('generalSettings');
        if (savedGeneral) setGeneralSettings(prev => ({ ...prev, ...JSON.parse(savedGeneral) }));
        const savedAbsensi = localStorage.getItem('absensiSettings');
        if (savedAbsensi) setAbsensiSettings(prev => ({ ...prev, ...JSON.parse(savedAbsensi) }));
        const savedLeave = localStorage.getItem('leaveSettings');
        if (savedLeave) setLeaveSettings(prev => ({ ...prev, ...JSON.parse(savedLeave) }));
      }
    };
    fetchSettings();
    fetchSpreadsheetStatus(false);
  }, []);

  const handleGeneralChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { id, value } = e.target;
    setGeneralSettings(prev => ({ ...prev, [id]: value }));
  };

  const handleAbsensiChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { id, value } = e.target;
    setAbsensiSettings(prev => ({ ...prev, [id]: value }));
  };

  const handleLeaveChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { id, value } = e.target;
    setLeaveSettings(prev => ({ ...prev, [id]: value }));
  };

  const saveSetting = async (
    key: string,
    value: any,
    setSaving: (val: boolean) => void,
    successMessage: string,
    extraPayload?: Record<string, any>
  ) => {
    setSaving(true);
    try {
      const response = await fetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key, value, ...(extraPayload || {}) })
      });
      const data = await response.json();
      if (response.ok && data.success !== false) {
        localStorage.setItem(key, JSON.stringify(value));
        toast.success(successMessage);
        return data;
      } else {
        toast.error(data.message || "Gagal menyimpan pengaturan ke server");
        return null;
      }
    } catch (error) {
      console.error(`Error saving ${key}:`, error);
      toast.error("Terjadi kesalahan jaringan");
      return null;
    } finally {
      setSaving(false);
    }
  };

  const handleSaveGeneral = async () => {
    let iconsToSend = pendingPwaIcons;

    // Ensure existing legacy logo also gets proper 180/192/512/maskable icons when saving
    if (!logoCleared && !iconsToSend && generalSettings.appLogo && generalSettings.appLogo.startsWith('data:image/')) {
      try {
        const generated = await generateBrandingAssetsFromImage(generalSettings.appLogo);
        iconsToSend = generated.pwaIcons;
      } catch (err) {
        console.warn('Could not regenerate PWA icons from existing logo:', err);
      }
    }

    const resData = await saveSetting(
      'generalSettings',
      generalSettings,
      setIsSavingGeneral,
      "Pengaturan Umum, nama, dan icon aplikasi berhasil disimpan!",
      logoCleared
        ? { clearPwaIcons: true }
        : iconsToSend
          ? { pwaIcons: iconsToSend }
          : undefined
    );

    if (resData) {
      const nextVersion = resData.brandingVersion as string | undefined;
      setBrandingVersion(nextVersion);
      setPendingPwaIcons(null);
      setLogoCleared(false);
      const detail = {
        appName: generalSettings.appName,
        appLogo: generalSettings.appLogo,
        brandingVersion: nextVersion,
      };
      syncDocumentBranding(detail);
      emitBrandingUpdated(detail);
    }
  };

  const handleSaveAbsensi = () => {
    saveSetting('absensiSettings', absensiSettings, setIsSavingAbsensi, "Pengaturan Absensi berhasil disimpan!");
  };

  const handleSaveLeave = () => {
    saveSetting('leaveSettings', leaveSettings, setIsSavingLeave, "Pengaturan Izin & Cuti berhasil disimpan!");
  };

  const handleExportUsers = async () => {
    try {
      const [adminsRes, empRes] = await Promise.all([
        fetch('/api/admins'),
        fetch('/api/employees')
      ]);
      const adminsList = adminsRes.ok ? await adminsRes.json() : [];
      const empList = empRes.ok ? await empRes.json() : [];

      const workbook = new ExcelJS.Workbook();
      const worksheet = workbook.addWorksheet('Data User');
      worksheet.addRow(['ID', 'NIP', 'Nama', 'Email', 'Role']);
      adminsList.forEach((a: any) => {
        worksheet.addRow([a.id || '', a.nip || '', a.name || '', a.email || '', a.group || 'Admin']);
      });
      empList.forEach((e: any) => {
        worksheet.addRow([e.id || '', e.nip || '', e.name || '', e.email || '', 'User']);
      });

      const buffer = await workbook.xlsx.writeBuffer();
      const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Data_User_${format(getServerTime(), 'yyyy-MM-dd')}.xlsx`;
      a.click();
      window.URL.revokeObjectURL(url);
      toast.success("Data User berhasil diekspor!");
    } catch (error) {
      console.error('Error exporting users:', error);
      toast.error("Gagal mengekspor data user");
    }
  };

  const handleExportAbsensi = async () => {
    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet('Data Absensi');
    worksheet.addRow(['Tanggal', 'Nama', 'Status', 'Jam Masuk']);
    worksheet.addRow(['2026-04-01', 'Admin User', 'Hadir', '07:45']);
    worksheet.addRow(['2026-04-01', 'Regular User', 'Hadir', '07:50']);
    
    const buffer = await workbook.xlsx.writeBuffer();
    const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Data_Absensi_Semua_${format(getServerTime(), 'yyyy-MM-dd')}.xlsx`;
    a.click();
    window.URL.revokeObjectURL(url);
    toast.success("Data Absensi berhasil diekspor!");
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Sistem</h1>
        <p className="text-sm text-slate-500">Pengaturan aplikasi dan manajemen data.</p>
      </div>

      <Tabs value={currentTab} onValueChange={handleTabChange} className="space-y-4">
        <TabsList className="grid grid-cols-2 md:grid-cols-6 h-auto p-1 bg-slate-100 dark:bg-slate-800">
          <TabsTrigger value="general" className="text-xs sm:text-sm py-2">Umum</TabsTrigger>
          <TabsTrigger value="absensi" className="text-xs sm:text-sm py-2">Absensi</TabsTrigger>
          <TabsTrigger value="leave" className="text-xs sm:text-sm py-2">Izin & Cuti</TabsTrigger>
          <TabsTrigger value="lokasi" className="text-xs sm:text-sm py-2">Lokasi</TabsTrigger>
          <TabsTrigger value="data" className="text-xs sm:text-sm py-2">Manajemen Data</TabsTrigger>
          <TabsTrigger value="spreadsheet" className="text-xs sm:text-sm py-2 flex items-center justify-center gap-1.5">
            <span>Spreadsheet</span>
            <span className={`h-2 w-2 rounded-full ${spreadsheetStatus?.connected ? 'bg-emerald-500' : 'bg-rose-500'}`} />
          </TabsTrigger>
        </TabsList>

        <TabsContent value="general">
          <Card>
            <CardHeader>
              <CardTitle>Pengaturan Umum</CardTitle>
              <CardDescription>Atur informasi dasar aplikasi dan instansi.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-2">
                <Label htmlFor="appName">Nama Aplikasi</Label>
                <Input id="appName" value={generalSettings.appName} onChange={handleGeneralChange} placeholder="Contoh: Si Abon" />
                <p className="text-xs text-slate-500">
                  Nama singkat shortcut di layar depan HP: <span className="font-medium text-slate-700 dark:text-slate-300">{computeShortName(generalSettings.appName)}</span>
                </p>
              </div>
              <div className="grid gap-2">
                <Label htmlFor="appLogo">Logo &amp; Icon Aplikasi</Label>
                <div className="flex flex-col sm:flex-row gap-4 items-start">
                  <div className="flex flex-col items-center gap-1.5 shrink-0">
                    <div className="w-16 h-16 rounded-2xl border border-slate-200 dark:border-slate-700 flex items-center justify-center overflow-hidden bg-slate-100 dark:bg-slate-800 shadow-sm">
                      <img
                        src={
                          logoCleared
                            ? '/pwa-192x192.png'
                            : (generalSettings.appLogo || `/api/app-icon?size=192${brandingVersion ? `&v=${encodeURIComponent(brandingVersion)}` : ''}`)
                        }
                        alt="Preview Icon Aplikasi"
                        className="w-full h-full object-contain"
                      />
                    </div>
                    <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300 max-w-[80px] truncate text-center">
                      {computeShortName(generalSettings.appName)}
                    </span>
                    <span className="flex items-center gap-1 text-[10px] text-slate-400">
                      <Smartphone className="h-3 w-3" /> Layar HP
                    </span>
                  </div>
                  <div className="flex-1 w-full space-y-2">
                    <div className="flex flex-col sm:flex-row gap-2 items-stretch sm:items-center">
                      <Input
                        id="appLogo"
                        type="file"
                        accept=".jpg,.jpeg,.png,.webp"
                        disabled={isProcessingLogo}
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          if (file.size > 2 * 1024 * 1024) {
                            toast.error("Ukuran file logo maksimal 2MB.");
                            e.target.value = "";
                            return;
                          }
                          setIsProcessingLogo(true);
                          const reader = new FileReader();
                          reader.onloadend = async () => {
                            try {
                              const dataUrl = reader.result as string;
                              const assets = await generateBrandingAssetsFromImage(dataUrl);
                              setGeneralSettings(prev => ({ ...prev, appLogo: assets.appLogo }));
                              setPendingPwaIcons(assets.pwaIcons);
                              setLogoCleared(false);
                              toast.success("Logo & icon shortcut siap disimpan!");
                            } catch (err) {
                              console.error('Failed to process logo:', err);
                              toast.error("Gagal memproses file gambar logo.");
                            } finally {
                              setIsProcessingLogo(false);
                            }
                          };
                          reader.onerror = () => {
                            setIsProcessingLogo(false);
                            toast.error("Gagal membaca file gambar.");
                          };
                          reader.readAsDataURL(file);
                        }}
                      />
                      {generalSettings.appLogo && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="shrink-0 text-rose-600 hover:text-rose-700 hover:bg-rose-50"
                          onClick={() => {
                            setGeneralSettings(prev => ({ ...prev, appLogo: "" }));
                            setPendingPwaIcons(null);
                            setLogoCleared(true);
                            const input = document.getElementById('appLogo') as HTMLInputElement | null;
                            if (input) input.value = "";
                          }}
                        >
                          <Trash2 className="h-4 w-4 mr-1" />
                          Hapus Logo
                        </Button>
                      )}
                    </div>
                    <p className="text-xs text-slate-500">
                      {isProcessingLogo
                        ? "Memproses logo & ukuran icon HP (180px, 192px, 512px)..."
                        : "Format: PNG, JPG, JPEG, WEBP (maks. 2MB). Logo otomatis dijadikan icon shortcut layar depan HP, favicon, dan header aplikasi."}
                    </p>
                    <p className="text-[11px] text-slate-400">
                      Catatan: Pada Android Chrome, shortcut yang sudah terpasang diperbarui otomatis oleh sistem setelah beberapa waktu (atau langsung berubah jika dihapus lalu dipasang ulang). Pada iOS Safari, hapus lalu tambahkan ulang ke layar utama.
                    </p>
                  </div>
                </div>
              </div>
              <div className="grid gap-2">
                <Label htmlFor="companyName">Nama Instansi/Perusahaan</Label>
                <Input id="companyName" value={generalSettings.companyName} onChange={handleGeneralChange} />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="headName">Nama Kepala Instansi/Pimpinan</Label>
                <Input id="headName" value={generalSettings.headName} onChange={handleGeneralChange} />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="email">Email Instansi/Perusahaan</Label>
                <Input id="email" type="email" value={generalSettings.email} onChange={handleGeneralChange} />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="address">Alamat Instansi</Label>
                <Input id="address" value={generalSettings.address} onChange={handleGeneralChange} />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="mainLocation">Koordinat Kantor Induk / Pusat</Label>
                <Input id="mainLocation" value={generalSettings.mainLocation} onChange={handleGeneralChange} placeholder="-7.250445, 112.768845" />
                <p className="text-xs text-slate-500">Karyawan yang berada dalam radius 100 meter dari koordinat ini dapat melakukan absensi.</p>
              </div>
              <Button className="mt-4" onClick={handleSaveGeneral} disabled={isSavingGeneral || isProcessingLogo}>
                {isSavingGeneral ? "Menyimpan..." : "Simpan Perubahan"}
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="absensi">
          <Card>
            <CardHeader>
              <CardTitle>Pengaturan Absensi</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-2">
                <Label htmlFor="tolerance">Toleransi Keterlambatan (Menit)</Label>
                <Input id="tolerance" type="number" value={absensiSettings.tolerance} onChange={handleAbsensiChange} />
              </div>
              <div className="flex items-center space-x-2 mt-4">
                <input
                  type="checkbox"
                  id="enableCountdown"
                  checked={absensiSettings.enableCountdown}
                  onChange={(e) => setAbsensiSettings(prev => ({ ...prev, enableCountdown: e.target.checked }))}
                  className="h-4 w-4 rounded border-gray-300 relative cursor-pointer
                    appearance-none checked:bg-teal-600 checked:border-transparent
                    after:content-[''] after:hidden checked:after:block
                    after:absolute after:left-[4px] after:top-0.5 after:w-[5px] after:h-[10px] 
                    after:border-r-2 after:border-b-2 after:border-white after:rotate-45"
                />
                <Label htmlFor="enableCountdown">Aktifkan Hitung Mundur Absensi Masuk</Label>
              </div>
              <p className="text-xs text-slate-500 mt-1">Jika dinonaktifkan, karyawan bebas melakukan absensi jam berapapun.</p>
              
              <div className="flex items-center space-x-2 mt-4">
                <input
                  type="checkbox"
                  id="enableEarlyCheckout"
                  checked={absensiSettings.enableEarlyCheckout}
                  onChange={(e) => setAbsensiSettings(prev => ({ ...prev, enableEarlyCheckout: e.target.checked }))}
                  className="h-4 w-4 rounded border-gray-300 relative cursor-pointer
                    appearance-none checked:bg-teal-600 checked:border-transparent
                    after:content-[''] after:hidden checked:after:block
                    after:absolute after:left-[4px] after:top-0.5 after:w-[5px] after:h-[10px] 
                    after:border-r-2 after:border-b-2 after:border-white after:rotate-45"
                />
                <Label htmlFor="enableEarlyCheckout">Aktifkan Tombol Pulang Cepat</Label>
              </div>
              <p className="text-xs text-slate-500 mt-1 mb-4">Mengizinkan karyawan absen pulang lebih awal sebelum waktunya.</p>

              <Button className="mt-4" onClick={handleSaveAbsensi} disabled={isSavingAbsensi}>
                {isSavingAbsensi ? "Menyimpan..." : "Simpan Perubahan"}
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="leave">
          <Card>
            <CardHeader>
              <CardTitle>Pengaturan Izin & Cuti</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-2">
                <Label htmlFor="autoApprove">Auto-Approve (Hari)</Label>
                <Input id="autoApprove" type="number" value={leaveSettings.autoApprove} onChange={handleLeaveChange} />
                <p className="text-xs text-slate-500">Set 0 untuk menonaktifkan auto-approve.</p>
              </div>
              <Button className="mt-4" onClick={handleSaveLeave} disabled={isSavingLeave}>
                {isSavingLeave ? "Menyimpan..." : "Simpan Perubahan"}
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="lokasi">
          <Card>
            <CardHeader>
              <CardTitle>Pengaturan Lokasi</CardTitle>
              <CardDescription>Kelola lokasi kantor dan radius geofence.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {locations.map(loc => (
                <div key={loc.id} className="p-4 border rounded-lg space-y-4">
                  <div className="grid grid-cols-3 gap-2">
                    <Input value={loc.desa || ''} onChange={(e) => setLocations(prev => prev.map(l => l.id === loc.id ? {...l, desa: e.target.value} : l))} placeholder="Desa" />
                    <Input value={loc.kecamatan || ''} onChange={(e) => setLocations(prev => prev.map(l => l.id === loc.id ? {...l, kecamatan: e.target.value} : l))} placeholder="Kecamatan" />
                    <Input value={loc.kabupaten || ''} onChange={(e) => setLocations(prev => prev.map(l => l.id === loc.id ? {...l, kabupaten: e.target.value} : l))} placeholder="Kabupaten" />
                  </div>
                  <div className="flex justify-between items-center">
                    <h3 className="font-bold">{loc.desa || 'Desa'}, {loc.kecamatan || 'Kecamatan'}, {loc.kabupaten || 'Kabupaten'}</h3>
                    <div className="flex items-center gap-2">
                      <Label htmlFor={`radius-${loc.id}`}>Radius (m):</Label>
                      <Input 
                        id={`radius-${loc.id}`} 
                        type="number" 
                        value={loc.radius || 0} 
                        onChange={(e) => {
                          const newRadius = parseInt(e.target.value);
                          setLocations(prev => prev.map(l => l.id === loc.id ? {...l, radius: newRadius} : l));
                        }}
                        className="w-20"
                      />
                    </div>
                  </div>
                  <div className="aspect-video w-full bg-slate-100 rounded-lg overflow-hidden">
                    <iframe
                      width="100%"
                      height="100%"
                      frameBorder="0"
                      scrolling="no"
                      marginHeight={0}
                      marginWidth={0}
                      src={`https://www.openstreetmap.org/export/embed.html?marker=${(loc.coordinates || '0,0').split(',')[0]},${(loc.coordinates || '0,0').split(',')[1]}&layer=mapnik`}
                      style={{ border: '0' }}
                    />
                  </div>
                </div>
              ))}
              <Button onClick={async () => {
                setIsSavingLocations(true);
                try {
                  for (const loc of locations) {
                    await fetch('/api/locations', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify(loc)
                    });
                  }
                  toast.success("Pengaturan lokasi berhasil disimpan!");
                } catch (error) {
                  toast.error("Gagal menyimpan pengaturan lokasi");
                } finally {
                  setIsSavingLocations(false);
                }
              }} disabled={isSavingLocations}>
                {isSavingLocations ? "Menyimpan..." : "Simpan Perubahan"}
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="data">
          <Card>
            <CardHeader>
              <CardTitle>Manajemen Data</CardTitle>
              <CardDescription>Import dan export data sistem.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex gap-4">
                <Button variant="outline" onClick={handleExportUsers}>Export Data User (Excel)</Button>
                <Button variant="outline" onClick={handleExportAbsensi}>Export Data Absensi (Excel)</Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="spreadsheet">
          <Card>
            <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4">
              <div>
                <CardTitle className="flex items-center gap-2 text-xl font-bold">
                  <FileSpreadsheet className="h-6 w-6 text-emerald-600" />
                  Status Koneksi Google Spreadsheet
                </CardTitle>
                <CardDescription>
                  Pemantauan status integrasi Google Spreadsheet untuk absensi dan master data
                </CardDescription>
              </div>
              <Button 
                variant="outline" 
                size="sm" 
                onClick={() => fetchSpreadsheetStatus(true)} 
                disabled={isTestingSpreadsheet}
                className="flex items-center gap-2 shrink-0 self-start sm:self-auto"
              >
                <RefreshCw className={`h-4 w-4 ${isTestingSpreadsheet ? 'animate-spin' : ''}`} />
                {isTestingSpreadsheet ? "Menguji Koneksi..." : "Uji & Refresh Koneksi"}
              </Button>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Connection Status Banner */}
              <div className={`p-4 rounded-xl border flex items-start gap-4 ${
                spreadsheetStatus?.connected 
                  ? 'bg-emerald-50/70 border-emerald-200 dark:bg-emerald-950/20 dark:border-emerald-800' 
                  : 'bg-rose-50/70 border-rose-200 dark:bg-rose-950/20 dark:border-rose-800'
              }`}>
                {spreadsheetStatus?.connected ? (
                  <CheckCircle2 className="h-6 w-6 text-emerald-600 shrink-0 mt-0.5" />
                ) : (
                  <XCircle className="h-6 w-6 text-rose-600 shrink-0 mt-0.5" />
                )}
                <div className="flex-1 space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className={`font-semibold text-base ${spreadsheetStatus?.connected ? 'text-emerald-900 dark:text-emerald-200' : 'text-rose-900 dark:text-rose-200'}`}>
                      {spreadsheetStatus?.connected ? 'Terhubung Aktif ke Google Spreadsheet' : 'Belum Terhubung ke Google Spreadsheet'}
                    </h3>
                    <span className={`text-xs px-2.5 py-0.5 rounded-full font-medium ${
                      spreadsheetStatus?.connected 
                        ? 'bg-emerald-200 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-200' 
                        : 'bg-rose-200 text-rose-800 dark:bg-rose-900 dark:text-rose-200'
                    }`}>
                      {spreadsheetStatus?.connected ? 'ONLINE SPREADSHEET' : 'FALLBACK LOCAL DB'}
                    </span>
                  </div>
                  <p className="text-sm text-slate-600 dark:text-slate-400">
                    {spreadsheetStatus?.connected 
                      ? `Dokumen Spreadsheet: "${spreadsheetStatus.spreadsheetTitle}" (${spreadsheetStatus.sheetCount || 0} sheet terdeteksi)`
                      : (spreadsheetStatus?.error || 'Aplikasi sedang berjalan dengan database internal sementara.')}
                  </p>
                </div>
              </div>

              {/* Environment Checklist */}
              <div className="space-y-3">
                <h4 className="font-semibold text-sm text-slate-800 dark:text-slate-200 flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-emerald-600" />
                  Pemeriksaan Konfigurasi Server (Environment Variables)
                </h4>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div className="p-3 rounded-lg border bg-slate-50 dark:bg-slate-900 space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-mono text-slate-500">SPREADSHEET_ID</span>
                      {spreadsheetStatus?.envCheck?.hasSpreadsheetId ? (
                        <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                      ) : (
                        <XCircle className="h-4 w-4 text-rose-600" />
                      )}
                    </div>
                    <p className="text-xs font-medium truncate text-slate-700 dark:text-slate-300">
                      {spreadsheetStatus?.envCheck?.spreadsheetIdPreview || 'Belum diatur'}
                    </p>
                  </div>

                  <div className="p-3 rounded-lg border bg-slate-50 dark:bg-slate-900 space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-mono text-slate-500">SERVICE_ACCOUNT_EMAIL</span>
                      {spreadsheetStatus?.envCheck?.hasClientEmail ? (
                        <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                      ) : (
                        <XCircle className="h-4 w-4 text-rose-600" />
                      )}
                    </div>
                    <p className="text-xs font-medium truncate text-slate-700 dark:text-slate-300">
                      {spreadsheetStatus?.envCheck?.clientEmailPreview || 'Belum diatur'}
                    </p>
                  </div>

                  <div className="p-3 rounded-lg border bg-slate-50 dark:bg-slate-900 space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-mono text-slate-500">GOOGLE_PRIVATE_KEY</span>
                      {spreadsheetStatus?.envCheck?.privateKeyValidPEM ? (
                        <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                      ) : (
                        <XCircle className="h-4 w-4 text-rose-600" />
                      )}
                    </div>
                    <p className="text-xs font-medium text-slate-700 dark:text-slate-300">
                      {spreadsheetStatus?.envCheck?.hasPrivateKey 
                        ? (spreadsheetStatus?.envCheck?.privateKeyValidPEM ? 'Format RSA PEM Valid' : 'Format Key Belum Sesuai') 
                        : 'Belum diatur'}
                    </p>
                  </div>
                </div>
              </div>

              {/* Sheet Details if connected */}
              {spreadsheetStatus?.connected && spreadsheetStatus.sheets && (
                <div className="space-y-3">
                  <h4 className="font-semibold text-sm text-slate-800 dark:text-slate-200 flex items-center gap-2">
                    <Database className="h-4 w-4 text-emerald-600" />
                    Sheet Terhubung di Spreadsheet
                  </h4>
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
                    {spreadsheetStatus.sheets.map((sheetName) => (
                      <div key={sheetName} className="p-2.5 rounded-lg border bg-white dark:bg-slate-900 flex items-center justify-between text-xs">
                        <span className="font-medium text-slate-700 dark:text-slate-300">{sheetName}</span>
                        <span className="text-slate-400 font-mono">
                          {spreadsheetStatus.sheetStats?.[sheetName]?.rowCount ? `${spreadsheetStatus.sheetStats[sheetName].rowCount} baris` : 'Aktif'}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Troubleshooting Guide */}
              <div className="p-4 rounded-lg bg-amber-50/50 border border-amber-200 dark:bg-amber-950/20 dark:border-amber-800 space-y-2">
                <h4 className="text-xs font-bold text-amber-900 dark:text-amber-300 flex items-center gap-1.5">
                  <AlertCircle className="h-4 w-4" />
                  Langkah Memastikan Akses Google Spreadsheet:
                </h4>
                <ol className="text-xs text-amber-800 dark:text-amber-400 space-y-1.5 list-decimal list-inside">
                  <li>Buka spreadsheet Anda di Google Drive.</li>
                  <li>Klik tombol <strong>Bagikan (Share)</strong> di kanan atas spreadsheet.</li>
                  <li>Tambahkan email Service Account berikut:
                    <div className="my-1">
                      <code className="bg-amber-100 dark:bg-amber-900 text-amber-950 dark:text-amber-200 px-2 py-1 rounded text-[11px] font-mono select-all inline-block">
                        {spreadsheetStatus?.clientEmail || spreadsheetStatus?.envCheck?.clientEmailPreview || 'service-account@...iam.gserviceaccount.com'}
                      </code>
                    </div>
                  </li>
                  <li>Pilih peran sebagai <strong>Editor</strong> (bukan Pelihat/Viewer) dan hilangkan centang "Beritahu orang".</li>
                  <li>Klik tombol <strong>"Uji & Refresh Koneksi"</strong> di pojok kanan atas untuk memverifikasi.</li>
                </ol>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
