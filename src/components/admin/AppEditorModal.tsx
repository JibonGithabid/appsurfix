import { useEffect, useRef, useState, FormEvent, ChangeEvent } from 'react';
import { ImagePlus, PackagePlus, Trash2, UploadCloud, X } from 'lucide-react';
import {
  ANDROID_VERSIONS,
  APP_CATEGORIES,
  AppRecord,
  FILE_LIMITS,
  STORAGE_BUCKETS,
} from '../../types/app';
import {
  createAppRecord,
  removeStorageObjectsQuietly,
  updateAppRecord,
  uploadAssetWithProgress,
} from '../../lib/api';
import {
  computeSha256,
  extractStoragePathFromPublicUrl,
  formatBytes,
  slugify,
  validateApkFile,
  validateImageFile,
} from '../../lib/utils';
import { useToast } from '../../context/ToastContext';

interface AppEditorModalProps {
  open: boolean;
  editingApp: AppRecord | null;
  mode: 'create' | 'edit' | 'replace-apk';
  onClose: () => void;
  onSaved: (saved: AppRecord) => void;
}

export function AppEditorModal({ open, editingApp, mode, onClose, onSaved }: AppEditorModalProps) {
  const { showToast } = useToast();

  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [slugEdited, setSlugEdited] = useState(false);
  const [shortDescription, setShortDescription] = useState('');
  const [fullDescription, setFullDescription] = useState('');
  const [category, setCategory] = useState<string>(APP_CATEGORIES[0].name);
  const [version, setVersion] = useState('1.0.0');
  const [minAndroid, setMinAndroid] = useState<string>('Android 8.0 (Oreo)');
  const [developerName, setDeveloperName] = useState('');
  const [featuresText, setFeaturesText] = useState('');
  const [isFeatured, setIsFeatured] = useState(false);
  const [isPublished, setIsPublished] = useState(false);

  // Asset files selected for upload
  const [apkFile, setApkFile] = useState<File | null>(null);
  const [computedSha256, setComputedSha256] = useState<string | null>(null);
  const [hashingProgress, setHashingProgress] = useState<number | null>(null);

  const [iconFile, setIconFile] = useState<File | null>(null);
  const [iconPreview, setIconPreview] = useState<string | null>(null);

  const [existingScreenshots, setExistingScreenshots] = useState<string[]>([]);
  const [newScreenshotFiles, setNewScreenshotFiles] = useState<File[]>([]);
  const [newScreenshotPreviews, setNewScreenshotPreviews] = useState<string[]>([]);

  const [saving, setSaving] = useState(false);
  const [uploadStatus, setUploadStatus] = useState<string | null>(null);
  const [uploadPercent, setUploadPercent] = useState<number>(0);
  const [error, setError] = useState<string | null>(null);

  const objectUrlsRef = useRef<Set<string>>(new Set());

  const revokeAllObjectUrls = () => {
    objectUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
    objectUrlsRef.current.clear();
  };

  useEffect(() => {
    if (!open) {
      revokeAllObjectUrls();
      return;
    }
    setError(null);
    setSaving(false);
    setUploadStatus(null);
    setUploadPercent(0);
    setApkFile(null);
    setComputedSha256(null);
    setHashingProgress(null);
    setIconFile(null);
    setNewScreenshotFiles([]);
    setNewScreenshotPreviews([]);

    if (editingApp) {
      setName(editingApp.name);
      setSlug(editingApp.slug);
      setSlugEdited(true);
      setShortDescription(editingApp.short_description);
      setFullDescription(editingApp.full_description);
      setCategory(editingApp.category);
      setVersion(editingApp.version);
      setMinAndroid(editingApp.minimum_android_version);
      setDeveloperName(editingApp.developer_name);
      setFeaturesText((editingApp.features ?? []).join('\n'));
      setIsFeatured(editingApp.is_featured);
      setIsPublished(editingApp.is_published);
      setIconPreview(editingApp.icon_url);
      setExistingScreenshots(editingApp.screenshots ?? []);
    } else {
      setName('');
      setSlug('');
      setSlugEdited(false);
      setShortDescription('');
      setFullDescription('');
      setCategory(APP_CATEGORIES[0].name);
      setVersion('1.0.0');
      setMinAndroid('Android 8.0 (Oreo)');
      setDeveloperName('');
      setFeaturesText('');
      setIsFeatured(false);
      setIsPublished(false);
      setIconPreview(null);
      setExistingScreenshots([]);
    }
  }, [open, editingApp]);

  useEffect(() => {
    if (!open || slugEdited) return;
    setSlug(slugify(name));
  }, [name, slugEdited, open]);

  useEffect(() => {
    return () => {
      revokeAllObjectUrls();
    };
  }, []);

  if (!open) return null;

  const handleApkChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const validationErr = validateApkFile(file);
    if (validationErr) {
      setError(validationErr);
      return;
    }
    setError(null);
    setApkFile(file);
    setComputedSha256(null);
    setHashingProgress(0);
    try {
      const digest = await computeSha256(file, (pct) => setHashingProgress(pct));
      setComputedSha256(digest);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to compute SHA-256 checksum.');
    } finally {
      window.setTimeout(() => setHashingProgress(null), 500);
    }
  };

  const handleIconChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const validationErr = validateImageFile(file, 'icon');
    if (validationErr) {
      setError(validationErr);
      return;
    }
    setError(null);
    setIconFile(file);
    if (iconPreview?.startsWith('blob:')) {
      URL.revokeObjectURL(iconPreview);
      objectUrlsRef.current.delete(iconPreview);
    }
    const nextUrl = URL.createObjectURL(file);
    objectUrlsRef.current.add(nextUrl);
    setIconPreview(nextUrl);
  };

  const handleScreenshotsChange = (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (files.length === 0) return;

    const totalCount = existingScreenshots.length + newScreenshotFiles.length + files.length;
    if (totalCount > FILE_LIMITS.maxScreenshots) {
      setError(`You can upload up to ${FILE_LIMITS.maxScreenshots} screenshots per application.`);
      return;
    }

    for (const file of files) {
      const validationErr = validateImageFile(file, 'screenshot');
      if (validationErr) {
        setError(validationErr);
        return;
      }
    }

    setError(null);
    const createdUrls = files.map((f) => {
      const u = URL.createObjectURL(f);
      objectUrlsRef.current.add(u);
      return u;
    });
    setNewScreenshotFiles((prev) => [...prev, ...files]);
    setNewScreenshotPreviews((prev) => [...prev, ...createdUrls]);
  };

  const removeExistingScreenshot = (idx: number) => {
    setExistingScreenshots((prev) => prev.filter((_, i) => i !== idx));
  };

  const removeNewScreenshot = (idx: number) => {
    setNewScreenshotPreviews((prev) => {
      const target = prev[idx];
      if (target?.startsWith('blob:')) {
        URL.revokeObjectURL(target);
        objectUrlsRef.current.delete(target);
      }
      return prev.filter((_, i) => i !== idx);
    });
    setNewScreenshotFiles((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (mode === 'replace-apk') {
      if (!editingApp) return;
      if (!apkFile || !computedSha256) {
        setError('Select a new .apk file and wait for its SHA-256 checksum calculation.');
        return;
      }
      if (!version.trim()) {
        setError('Enter the new version number.');
        return;
      }

      setSaving(true);
      try {
        setUploadStatus('Uploading replacement APK…');
        const uploaded = await uploadAssetWithProgress({
          bucket: STORAGE_BUCKETS.apks,
          file: apkFile,
          slug: editingApp.slug,
          extensionFallback: 'apk',
          contentType: 'application/vnd.android.package-archive',
          onProgress: setUploadPercent,
        });

        setUploadStatus('Updating database listing…');
        const updated = await updateAppRecord(editingApp.id, {
          version: version.trim(),
          minimum_android_version: minAndroid.trim(),
          apk_path: uploaded.path,
          file_size: apkFile.size,
          sha256: computedSha256,
        });

        if (editingApp.apk_path && editingApp.apk_path !== uploaded.path) {
          await removeStorageObjectsQuietly(STORAGE_BUCKETS.apks, [editingApp.apk_path]);
        }

        showToast('success', 'APK replaced', `${updated.name} updated to v${updated.version}.`);
        onSaved(updated);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to replace APK.');
      } finally {
        setSaving(false);
        setUploadStatus(null);
      }
      return;
    }

    // Create or Edit full metadata validation
    const finalSlug = slugify(slug || name);
    if (name.trim().length < 2) {
      setError('App name must be at least 2 characters.');
      return;
    }
    if (!finalSlug) {
      setError('Provide a valid URL slug containing letters or numbers.');
      return;
    }
    if (shortDescription.trim().length < 10 || shortDescription.trim().length > 240) {
      setError('Short description must be between 10 and 240 characters.');
      return;
    }
    if (fullDescription.trim().length < 10) {
      setError('Full description must be at least 10 characters.');
      return;
    }
    if (!developerName.trim() || developerName.trim().length < 2) {
      setError('Enter the developer name.');
      return;
    }
    if (!version.trim()) {
      setError('Enter the version number.');
      return;
    }
    if (mode === 'create' && (!apkFile || !computedSha256)) {
      setError('Upload a valid .apk file and wait for its SHA-256 checksum to finish.');
      return;
    }

    const features = featuresText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);

    setSaving(true);
    const newlyUploaded: { bucket: string; path: string }[] = [];
    try {
      let nextIconUrl = editingApp?.icon_url ?? null;
      if (iconFile) {
        setUploadStatus('Uploading app icon…');
        setUploadPercent(0);
        const iconUpload = await uploadAssetWithProgress({
          bucket: STORAGE_BUCKETS.icons,
          file: iconFile,
          slug: finalSlug,
          extensionFallback: 'png',
          onProgress: setUploadPercent,
        });
        newlyUploaded.push({ bucket: STORAGE_BUCKETS.icons, path: iconUpload.path });
        nextIconUrl = iconUpload.publicUrl;
      }

      const uploadedScreenshots: string[] = [...existingScreenshots];
      if (newScreenshotFiles.length > 0) {
        for (let i = 0; i < newScreenshotFiles.length; i += 1) {
          setUploadStatus(`Uploading screenshot ${i + 1} of ${newScreenshotFiles.length}…`);
          setUploadPercent(0);
          const shot = await uploadAssetWithProgress({
            bucket: STORAGE_BUCKETS.screenshots,
            file: newScreenshotFiles[i],
            slug: finalSlug,
            extensionFallback: 'png',
            onProgress: setUploadPercent,
          });
          newlyUploaded.push({ bucket: STORAGE_BUCKETS.screenshots, path: shot.path });
          uploadedScreenshots.push(shot.publicUrl);
        }
      }

      if (mode === 'create') {
        setUploadStatus('Uploading APK package…');
        setUploadPercent(0);
        const apkUpload = await uploadAssetWithProgress({
          bucket: STORAGE_BUCKETS.apks,
          file: apkFile!,
          slug: finalSlug,
          extensionFallback: 'apk',
          contentType: 'application/vnd.android.package-archive',
          onProgress: setUploadPercent,
        });
        newlyUploaded.push({ bucket: STORAGE_BUCKETS.apks, path: apkUpload.path });

        setUploadStatus('Saving application record…');
        const created = await createAppRecord({
          form: {
            name: name.trim(),
            slug: finalSlug,
            short_description: shortDescription.trim(),
            full_description: fullDescription.trim(),
            category,
            version: version.trim(),
            minimum_android_version: minAndroid,
            developer_name: developerName.trim(),
            features,
            is_featured: isFeatured,
            is_published: isPublished,
          },
          apk_path: apkUpload.path,
          file_size: apkFile!.size,
          sha256: computedSha256!,
          icon_url: nextIconUrl,
          screenshots: uploadedScreenshots,
        });

        showToast('success', 'Application created', `${created.name} saved to AppSurfix.`);
        onSaved(created);
      } else if (editingApp) {
        let nextApkPath = editingApp.apk_path;
        let nextFileSize = editingApp.file_size;
        let nextSha = editingApp.sha256 ?? undefined;

        if (apkFile && computedSha256) {
          setUploadStatus('Uploading replacement APK…');
          setUploadPercent(0);
          const apkUpload = await uploadAssetWithProgress({
            bucket: STORAGE_BUCKETS.apks,
            file: apkFile,
            slug: finalSlug,
            extensionFallback: 'apk',
            contentType: 'application/vnd.android.package-archive',
            onProgress: setUploadPercent,
          });
          newlyUploaded.push({ bucket: STORAGE_BUCKETS.apks, path: apkUpload.path });
          nextApkPath = apkUpload.path;
          nextFileSize = apkFile.size;
          nextSha = computedSha256;
        }

        setUploadStatus('Saving changes…');
        const updated = await updateAppRecord(editingApp.id, {
          name: name.trim(),
          slug: finalSlug,
          short_description: shortDescription.trim(),
          full_description: fullDescription.trim(),
          category,
          version: version.trim(),
          minimum_android_version: minAndroid,
          developer_name: developerName.trim(),
          features,
          is_featured: isFeatured,
          is_published: isPublished,
          icon_url: nextIconUrl,
          screenshots: uploadedScreenshots,
          apk_path: nextApkPath,
          file_size: nextFileSize,
          ...(nextSha ? { sha256: nextSha } : {}),
        });

        // Clean up removed icon or screenshots
        if (iconFile && editingApp.icon_url) {
          const oldIconPath = extractStoragePathFromPublicUrl(
            editingApp.icon_url,
            STORAGE_BUCKETS.icons
          );
          if (oldIconPath) await removeStorageObjectsQuietly(STORAGE_BUCKETS.icons, [oldIconPath]);
        }
        const removedShots = (editingApp.screenshots ?? []).filter(
          (url) => !existingScreenshots.includes(url)
        );
        if (removedShots.length > 0) {
          const oldShotPaths = removedShots
            .map((url) => extractStoragePathFromPublicUrl(url, STORAGE_BUCKETS.screenshots))
            .filter((p): p is string => Boolean(p));
          await removeStorageObjectsQuietly(STORAGE_BUCKETS.screenshots, oldShotPaths);
        }
        if (apkFile && editingApp.apk_path && editingApp.apk_path !== nextApkPath) {
          await removeStorageObjectsQuietly(STORAGE_BUCKETS.apks, [editingApp.apk_path]);
        }

        showToast('success', 'Application updated', `${updated.name} changes saved.`);
        onSaved(updated);
      }
    } catch (err) {
      // Roll back newly uploaded objects so failed DB writes don't leave orphaned files.
      if (newlyUploaded.length > 0) {
        const grouped = new Map<string, string[]>();
        newlyUploaded.forEach(({ bucket, path }) => {
          grouped.set(bucket, [...(grouped.get(bucket) ?? []), path]);
        });
        await Promise.all(
          Array.from(grouped.entries()).map(([bucket, paths]) =>
            removeStorageObjectsQuietly(bucket, paths)
          )
        );
      }
      setError(err instanceof Error ? err.message : 'Unable to save application.');
    } finally {
      setSaving(false);
      setUploadStatus(null);
    }
  };

  const title =
    mode === 'create'
      ? 'Upload New App'
      : mode === 'replace-apk'
        ? `Replace APK — ${editingApp?.name ?? ''}`
        : `Edit App — ${editingApp?.name ?? ''}`;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-950/65 p-4 backdrop-blur-xs sm:py-8"
      role="dialog"
      aria-modal="true"
      aria-labelledby="editor-modal-title"
      onClick={() => {
        if (!saving) onClose();
      }}
    >
      <div
        className="animate-fade-up w-full max-w-3xl rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-[#0C1425]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-200/80 px-6 py-4 dark:border-slate-800">
          <h2
            id="editor-modal-title"
            className="font-display text-lg font-bold text-slate-900 dark:text-white"
          >
            {title}
          </h2>
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            aria-label="Close editor"
            className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 disabled:opacity-50 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6 p-6">
          {error && (
            <div
              role="alert"
              className="rounded-xl border border-rose-500/30 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800 dark:border-rose-500/25 dark:bg-rose-950/30 dark:text-rose-200"
            >
              {error}
            </div>
          )}

          {/* APK Upload Block (shown in all modes) */}
          <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/70 p-4 dark:border-slate-700 dark:bg-[#070D19]/70">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3">
                <PackagePlus className="mt-0.5 h-5 w-5 shrink-0 text-blue-600 dark:text-blue-400" />
                <div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">
                    Android Package (.apk) {mode === 'edit' ? '(optional replacement)' : '*'}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    Maximum {formatBytes(FILE_LIMITS.apkMaxBytes)}. File size and SHA-256 checksum
                    are calculated automatically in your browser.
                  </p>
                </div>
              </div>
              <label className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-700 whitespace-nowrap shrink-0">
                <UploadCloud className="h-4 w-4" aria-hidden="true" />
                <span>{apkFile ? 'Choose different APK' : 'Select APK file'}</span>
                <input
                  type="file"
                  accept=".apk,application/vnd.android.package-archive"
                  className="sr-only"
                  onChange={handleApkChange}
                  disabled={saving}
                />
              </label>
            </div>

            {hashingProgress !== null && (
              <div className="mt-3">
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                  <div
                    className="h-full rounded-full bg-blue-600 transition-[width] duration-150"
                    style={{ width: `${hashingProgress}%` }}
                  />
                </div>
                <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                  Calculating SHA-256 digest… {hashingProgress}%
                </p>
              </div>
            )}

            {apkFile && (
              <div className="mt-3 space-y-1 border-t border-slate-200/80 pt-3 text-xs dark:border-slate-800">
                <p className="font-medium text-slate-900 dark:text-white">
                  {apkFile.name}{' '}
                  <span className="font-mono text-slate-500 dark:text-slate-400">
                    ({formatBytes(apkFile.size)})
                  </span>
                </p>
                {computedSha256 && (
                  <p className="break-all font-mono text-[11px] text-slate-600 dark:text-slate-300">
                    SHA-256: {computedSha256}
                  </p>
                )}
              </div>
            )}

            {!apkFile && editingApp && (
              <p className="mt-3 border-t border-slate-200/80 pt-3 font-mono text-[11px] text-slate-500 dark:border-slate-800 dark:text-slate-400">
                Current file: {editingApp.apk_path} ({formatBytes(editingApp.file_size)})
              </p>
            )}
          </div>

          {mode === 'replace-apk' ? (
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  New Version Number *
                </label>
                <input
                  type="text"
                  required
                  value={version}
                  onChange={(e) => setVersion(e.target.value)}
                  placeholder="2.1.0"
                  className="mt-1.5 h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-slate-700 dark:bg-[#070D19] dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Minimum Android Version *
                </label>
                <select
                  value={minAndroid}
                  onChange={(e) => setMinAndroid(e.target.value)}
                  className="mt-1.5 h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-[#070D19] dark:text-white"
                >
                  {ANDROID_VERSIONS.map((v) => (
                    <option key={v} value={v}>
                      {v}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          ) : (
            <>
              {/* Basic Info */}
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    App Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="FM Radio Tuner"
                    className="mt-1.5 h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-slate-700 dark:bg-[#070D19] dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    URL Slug *
                  </label>
                  <input
                    type="text"
                    required
                    value={slug}
                    onChange={(e) => {
                      setSlugEdited(true);
                      setSlug(slugify(e.target.value));
                    }}
                    placeholder="fm-radio-tuner"
                    className="mt-1.5 h-10 w-full rounded-xl border border-slate-300 bg-white px-3 font-mono text-xs text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-slate-700 dark:bg-[#070D19] dark:text-white"
                  />
                  <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                    Public route: /app/{slug || 'your-app'}
                  </p>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Category *
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="mt-1.5 h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-[#070D19] dark:text-white"
                  >
                    {APP_CATEGORIES.map((c) => (
                      <option key={c.slug} value={c.name}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Version *
                  </label>
                  <input
                    type="text"
                    required
                    value={version}
                    onChange={(e) => setVersion(e.target.value)}
                    placeholder="1.0.0"
                    className="mt-1.5 h-10 w-full rounded-xl border border-slate-300 bg-white px-3 font-mono text-sm text-slate-900 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-[#070D19] dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Minimum Android *
                  </label>
                  <select
                    value={minAndroid}
                    onChange={(e) => setMinAndroid(e.target.value)}
                    className="mt-1.5 h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-[#070D19] dark:text-white"
                  >
                    {ANDROID_VERSIONS.map((v) => (
                      <option key={v} value={v}>
                        {v}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Developer Name *
                </label>
                <input
                  type="text"
                  required
                  value={developerName}
                  onChange={(e) => setDeveloperName(e.target.value)}
                  placeholder="Publisher or independent developer"
                  className="mt-1.5 h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-[#070D19] dark:text-white"
                />
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Short Description *
                  </label>
                  <span className="font-mono text-[11px] tabular-nums text-slate-400">
                    {shortDescription.length}/240
                  </span>
                </div>
                <input
                  type="text"
                  required
                  maxLength={240}
                  value={shortDescription}
                  onChange={(e) => setShortDescription(e.target.value)}
                  placeholder="One concise sentence explaining what the app does."
                  className="mt-1.5 h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-[#070D19] dark:text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Full Description *
                </label>
                <textarea
                  required
                  rows={5}
                  value={fullDescription}
                  onChange={(e) => setFullDescription(e.target.value)}
                  placeholder="Describe the application's purpose, interface, permissions, and release notes…"
                  className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white p-3 text-sm leading-relaxed text-slate-900 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-[#070D19] dark:text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Key Features (one per line)
                </label>
                <textarea
                  rows={3}
                  value={featuresText}
                  onChange={(e) => setFeaturesText(e.target.value)}
                  placeholder={'Offline playback support\nLightweight battery footprint\nNo account required'}
                  className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white p-3 text-sm text-slate-900 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-[#070D19] dark:text-white"
                />
              </div>

              {/* Icon & Screenshots */}
              <div className="grid gap-6 border-t border-slate-200/80 pt-5 dark:border-slate-800 sm:grid-cols-12">
                <div className="sm:col-span-4">
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    App Icon (PNG/JPG/WebP, max 2 MB)
                  </label>
                  <div className="mt-2 flex items-center gap-3">
                    {iconPreview ? (
                      <img
                        src={iconPreview}
                        alt="App icon preview"
                        className="h-14 w-14 rounded-2xl object-cover ring-1 ring-slate-200 dark:ring-slate-700"
                      />
                    ) : (
                      <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-dashed border-slate-300 text-slate-400 dark:border-slate-700">
                        <ImagePlus className="h-5 w-5" />
                      </div>
                    )}
                    <label className="cursor-pointer rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800">
                      Upload icon
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        className="sr-only"
                        onChange={handleIconChange}
                        disabled={saving}
                      />
                    </label>
                  </div>
                </div>

                <div className="sm:col-span-8">
                  <div className="flex items-center justify-between gap-2">
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                      Screenshots (up to {FILE_LIMITS.maxScreenshots}, max 5 MB each)
                    </label>
                    <label className="cursor-pointer text-xs font-medium text-blue-600 hover:underline dark:text-blue-400">
                      + Add images
                      <input
                        type="file"
                        multiple
                        accept="image/png,image/jpeg,image/webp"
                        className="sr-only"
                        onChange={handleScreenshotsChange}
                        disabled={saving}
                      />
                    </label>
                  </div>

                  {existingScreenshots.length + newScreenshotPreviews.length > 0 ? (
                    <div className="mt-2.5 flex flex-wrap gap-2.5">
                      {existingScreenshots.map((src, idx) => (
                        <div key={`ex-${idx}`} className="group relative h-20 w-14 overflow-hidden rounded-lg border border-slate-200 dark:border-slate-700">
                          <img src={src} alt={`Screenshot ${idx + 1}`} className="h-full w-full object-cover" />
                          <button
                            type="button"
                            onClick={() => removeExistingScreenshot(idx)}
                            aria-label="Remove screenshot"
                            className="absolute right-0.5 top-0.5 rounded bg-slate-950/75 p-0.5 text-white hover:bg-rose-600"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      ))}
                      {newScreenshotPreviews.map((src, idx) => (
                        <div key={`new-${idx}`} className="group relative h-20 w-14 overflow-hidden rounded-lg border border-blue-500/50">
                          <img src={src} alt={`New screenshot ${idx + 1}`} className="h-full w-full object-cover" />
                          <button
                            type="button"
                            onClick={() => removeNewScreenshot(idx)}
                            aria-label="Remove new screenshot"
                            className="absolute right-0.5 top-0.5 rounded bg-slate-950/75 p-0.5 text-white hover:bg-rose-600"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                      No screenshots attached yet.
                    </p>
                  )}
                </div>
              </div>

              {/* Visibility Toggles */}
              <div className="flex flex-wrap gap-6 border-t border-slate-200/80 pt-5 dark:border-slate-800">
                <label className="flex cursor-pointer items-center gap-2.5 text-sm text-slate-700 dark:text-slate-200">
                  <input
                    type="checkbox"
                    checked={isPublished}
                    onChange={(e) => setIsPublished(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                  />
                  <span>Publish publicly</span>
                </label>
                <label className="flex cursor-pointer items-center gap-2.5 text-sm text-slate-700 dark:text-slate-200">
                  <input
                    type="checkbox"
                    checked={isFeatured}
                    onChange={(e) => setIsFeatured(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                  />
                  <span>Feature on homepage</span>
                </label>
              </div>
            </>
          )}

          {/* Upload Progress Bar */}
          {saving && uploadStatus && (
            <div className="rounded-xl border border-blue-500/25 bg-blue-50/70 p-3.5 dark:bg-blue-950/25">
              <div className="flex items-center justify-between text-xs font-medium text-blue-900 dark:text-blue-200">
                <span>{uploadStatus}</span>
                <span className="font-mono tabular-nums">{uploadPercent}%</span>
              </div>
              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-blue-200/70 dark:bg-blue-900/50">
                <div
                  className="h-full rounded-full bg-blue-600 transition-[width] duration-150 dark:bg-blue-400"
                  style={{ width: `${uploadPercent}%` }}
                />
              </div>
            </div>
          )}

          <div className="flex items-center justify-end gap-3 border-t border-slate-200/80 pt-5 dark:border-slate-800">
            <button
              type="button"
              disabled={saving}
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || hashingProgress !== null}
              className="rounded-xl bg-blue-600 px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-blue-700 disabled:opacity-60"
            >
              {saving
                ? 'Saving…'
                : mode === 'create'
                  ? 'Upload & Save App'
                  : mode === 'replace-apk'
                    ? 'Replace APK'
                    : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
