import React, { useState, useEffect, useRef } from 'react';
import { useSocial } from './SocialProvider';
import { uploadService } from '../../lib/services/upload.service';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '../ui/dialog';
import { Button } from '../ui/button';
import { Textarea } from '../ui/textarea';
import { Input } from '../ui/input';
import { Avatar, AvatarFallback } from '../ui/avatar';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select';
import { MapPin, Loader2, Upload, X, Camera, Users, Cloud } from 'lucide-react';
import { toast } from 'sonner';

const TRAVEL_MOODS = [
  { value: 'relaxed', label: '😌 Relaxed' },
  { value: 'adventure', label: '🏄‍♂️ Adventure' },
  { value: 'cultural', label: '🏛️ Cultural' },
  { value: 'roadtrip', label: '🚗 Road Trip' },
  { value: 'foodie', label: '🍕 Foodie' },
  { value: 'explore', label: '🌍 Explorer' },
];

export function PostCreator() {
  const { addPost, currentUser } = useSocial();
  const [isOpen, setIsOpen] = useState(false);
  const [caption, setCaption] = useState('');
  const [location, setLocation] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [travelMood, setTravelMood] = useState('explore');
  const [isPublishing, setIsPublishing] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [fileName, setFileName] = useState('');
  const [isDragging, setIsDragging] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const progressTimer = useRef<NodeJS.Timeout | null>(null);

  // Draft persistence
  useEffect(() => {
    const d = localStorage.getItem('social_v1_post_draft');
    if (d) { try { const p = JSON.parse(d); setCaption(p.caption||''); setLocation(p.location||''); setImageUrl(p.imageUrl||''); setTravelMood(p.travelMood||'explore'); } catch {} }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => localStorage.setItem('social_v1_post_draft', JSON.stringify({ caption, location, imageUrl, travelMood })), 1000);
    return () => clearTimeout(t);
  }, [caption, location, imageUrl, travelMood]);

  const handlePost = () => {
    if (!caption.trim()) { toast.error('Caption cannot be empty'); return; }
    setIsPublishing(true);
    setTimeout(() => {
      addPost({ userId: currentUser.id, type: imageUrl ? 'image' : 'text', content: imageUrl, caption, location, mood: travelMood, tags: [] });
      toast.success('Post published!');
      setCaption(''); setLocation(''); setImageUrl(''); setTravelMood('explore'); setFileName('');
      localStorage.removeItem('social_v1_post_draft');
      setIsPublishing(false); setIsOpen(false);
    }, 800);
  };

  const doUpload = async (file: File) => {
    setIsUploading(true);
    setFileName(file.name);
    setUploadProgress(0);

    // Simulate progress since Cloudinary fetch doesn't expose progress
    progressTimer.current = setInterval(() => {
      setUploadProgress(p => { if (p >= 90) return 90; return p + Math.random() * 15; });
    }, 200);

    try {
      const url = await uploadService.uploadImage(file);
      if (progressTimer.current) clearInterval(progressTimer.current);
      setUploadProgress(100);
      setTimeout(() => { setImageUrl(url); setIsUploading(false); setUploadProgress(0); }, 300);
    } catch {
      if (progressTimer.current) clearInterval(progressTimer.current);
      toast.error('Upload failed');
      setIsUploading(false); setUploadProgress(0); setFileName('');
    }
  };

  const onFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]; if (f) doUpload(f);
    e.target.value = '';
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault(); setIsDragging(false);
    const f = e.dataTransfer.files?.[0];
    if (f && f.type.startsWith('image/')) doUpload(f);
  };

  const removeImage = () => { setImageUrl(''); setFileName(''); };

  return (
    <Dialog open={isOpen} onOpenChange={o => { setIsOpen(o); if (!o && !imageUrl && !caption) localStorage.removeItem('social_v1_post_draft'); }}>

      {/* ── Trigger Card ── */}
      <div className="post-card-enhanced" style={{ padding: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <Avatar className="wa-avatar-40">
            {currentUser.avatar ? <img src={currentUser.avatar} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <AvatarFallback>{currentUser.name?.charAt(0) || 'U'}</AvatarFallback>}
          </Avatar>
          <DialogTrigger asChild>
            <button className="upload-trigger-input">Share your travel experience…</button>
          </DialogTrigger>
        </div>
        <div className="upload-trigger-actions">
          <DialogTrigger asChild><button className="upload-trigger-btn"><Camera size={15} style={{ color: '#3b82f6' }} /> Photo</button></DialogTrigger>
          <DialogTrigger asChild><button className="upload-trigger-btn"><MapPin size={15} style={{ color: '#10b981' }} /> Destination</button></DialogTrigger>
          <DialogTrigger asChild><button className="upload-trigger-btn"><Users size={15} style={{ color: '#8b5cf6' }} /> Group Post</button></DialogTrigger>
        </div>
      </div>

      {/* ── Upload Dialog ── */}
      <DialogContent className="upload-dialog">
        <DialogHeader className="upload-dialog-header">
          <DialogTitle className="upload-dialog-title">Upload file</DialogTitle>
          <button className="upload-dialog-close" onClick={() => setIsOpen(false)}><X size={18} /></button>
        </DialogHeader>

        <div className="upload-dialog-body">

          {/* STATE 1: No image — show upload zone */}
          {!imageUrl && !isUploading && (
            <div
              className={`upload-dropzone ${isDragging ? 'upload-dropzone--active' : ''}`}
              onDragOver={e => { e.preventDefault(); setIsDragging(true); }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={onDrop}
              onClick={() => fileInputRef.current?.click()}
            >
              <div className="upload-dropzone-icon">
                <Cloud size={32} />
              </div>
              <p className="upload-dropzone-text">
                Drag and Drop or <span className="upload-dropzone-link">Choose a file</span> to upload
              </p>
              <p className="upload-dropzone-hint">PNG, JPG or WEBP</p>
              <input ref={fileInputRef} type="file" accept="image/*" style={{ display: 'none' }} onChange={onFileChange} />
            </div>
          )}

          {/* STATE 2: Uploading — show progress */}
          {isUploading && (
            <div className="upload-progress-zone">
              <div className="upload-dropzone-icon"><Loader2 size={32} style={{ animation: 'spin 1s linear infinite' }} /></div>
              <p className="upload-progress-filename">{fileName}</p>
              <div className="upload-progress-bar-track">
                <div className="upload-progress-bar-fill" style={{ width: `${uploadProgress}%` }} />
              </div>
              <p className="upload-progress-pct">{Math.round(uploadProgress)}%</p>
            </div>
          )}

          {/* STATE 3: Image uploaded — preview + compose */}
          {imageUrl && !isUploading && (
            <div className="upload-compose">
              {/* Preview constrained to upload zone size */}
              <div className="upload-preview-wrap">
                <img src={imageUrl} alt="Preview" className="upload-preview-img" />
                <button className="upload-preview-remove" onClick={removeImage} title="Remove"><X size={16} /></button>
              </div>

              {/* Caption */}
              <div className="upload-compose-field">
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
                  <Avatar className="wa-avatar-40" style={{ flexShrink: 0, marginTop: 2 }}>
                    {currentUser.avatar ? <img src={currentUser.avatar} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <AvatarFallback>{currentUser.name?.charAt(0) || 'U'}</AvatarFallback>}
                  </Avatar>
                  <Textarea
                    placeholder="Share your travel experience…"
                    className="upload-compose-textarea"
                    value={caption}
                    onChange={e => setCaption(e.target.value)}
                    autoFocus
                  />
                </div>
              </div>

              {/* Location + Mood row */}
              <div className="upload-compose-meta">
                <div className="upload-compose-meta-item">
                  <MapPin size={15} style={{ color: '#94a3b8', flexShrink: 0 }} />
                  <Input placeholder="Add location" className="upload-compose-meta-input" value={location} onChange={e => setLocation(e.target.value)} />
                </div>
                <div className="upload-compose-meta-item" style={{ borderLeft: '1px solid #f0f2f5', paddingLeft: 12 }}>
                  <span style={{ fontSize: 11, fontWeight: 600, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.03em', flexShrink: 0 }}>Mood</span>
                  <Select value={travelMood} onValueChange={setTravelMood}>
                    <SelectTrigger className="upload-compose-meta-input" style={{ border: 'none', padding: 0, boxShadow: 'none', height: 28, background: 'transparent' }}>
                      <SelectValue placeholder="Select" />
                    </SelectTrigger>
                    <SelectContent style={{ background: 'white' }}>
                      {TRAVEL_MOODS.map(m => <SelectItem key={m.value} value={m.value} style={{ fontSize: 13, cursor: 'pointer' }}>{m.label}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="upload-dialog-footer">
          <button className="upload-footer-cancel" onClick={() => setIsOpen(false)}>Cancel</button>
          {imageUrl && (
            <button className="upload-footer-submit" onClick={handlePost} disabled={!caption.trim() || isPublishing}>
              {isPublishing ? <Loader2 size={16} style={{ animation: 'spin 1s linear infinite' }} /> : 'Share Post'}
            </button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
