import React, { useEffect, useMemo, useState, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import { AnimatePresence, motion } from 'framer-motion';
import { Heart, House, Mail, Images, CalendarHeart, Gift, LogOut, Plus, Music2, LockKeyhole, Sparkles, Send, X, Camera, ArrowRight } from 'lucide-react';
import { supabase, isConfigured } from './supabase';
import './style.css';

const ANNIVERSARY = new Date('2026-03-21');
const nav = [{id:'home',label:'Beranda',Icon:House},{id:'letters',label:'Surat',Icon:Mail},{id:'moments',label:'Kenangan',Icon:Images},{id:'journey',label:'Perjalanan',Icon:CalendarHeart},{id:'surprises',label:'Kejutan',Icon:Gift}];
const sampleLetters = [
 {id:'sample-1',title:'Untuk kamu, rumah ternyamanku',body:'Terima kasih sudah hadir dan menjadi bagian indah dalam hidupku. Semoga kita selalu punya alasan untuk saling memilih, bahkan pada hari-hari yang tidak mudah.',created_at:'2024-11-21',sender_name:'Fathir'},
 {id:'sample-2',title:'Satu hal yang ingin aku ingatkan',body:'Kamu berharga. Jangan lupa beristirahat, tersenyum, dan menyayangi dirimu sendiri. Aku selalu mendukung langkah baikmu.',created_at:'2026-04-20',sender_name:'Fathir'}
];
function monthsTogether() {
  const today = new Date();

  let months =
    (today.getFullYear() - ANNIVERSARY.getFullYear()) * 12 +
    (today.getMonth() - ANNIVERSARY.getMonth());

  if (today.getDate() < ANNIVERSARY.getDate()) {
    months--;
  }

  return Math.max(0, months);
}
function App(){
 const [session,setSession]=useState(null),[profile,setProfile]=useState(null),[relationship,setRelationship]=useState(null),[page,setPage]=useState('home');
 const [letters,setLetters]=useState(sampleLetters),[moments,setMoments]=useState([]),[journey,setJourney]=useState([]),[surprises,setSurprises]=useState([]);
 const [loading,setLoading]=useState(false),[authMode,setAuthMode]=useState('login'),[email,setEmail]=useState(''),[password,setPassword]=useState(''),[displayName,setDisplayName]=useState('');   
 const [modal,setModal]=useState(null),[toast,setToast]=useState(''),[musicOn,setMusicOn]=useState(false);
 const [editingItem,setEditingItem]=useState(null);
 const [musicTracks,setMusicTracks]=useState([]);
const [currentTrack,setCurrentTrack]=useState(null);
const [isPlaying,setIsPlaying]=useState(false);
const [musicLoading,setMusicLoading]=useState(false);
const [showMusicLibrary,setShowMusicLibrary]=useState(false);
const audioRef = useRef(null);
 const demo=!isConfigured;
 useEffect(()=>{if(!supabase){setLoading(false);return;} supabase.auth.getSession().then(({data})=>setSession(data.session)); const {data:{subscription}}=supabase.auth.onAuthStateChange((_e,s)=>setSession(s)); return ()=>subscription.unsubscribe();},[]);
 useEffect(()=>{if(session) loadData(); else {setProfile(null);setRelationship(null);}},[session]);
 
async function loadData() {
  if (!session?.user?.id || !supabase) return;

  setLoading(true);

  try {
    const uid = session.user.id;

    // Mengambil profil pengguna
    const { data: p, error: profileError } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', uid)
      .maybeSingle();

    if (profileError) throw profileError;
    setProfile(p);

    // Memeriksa keanggotaan pengguna
    const { data: member, error: memberError } = await supabase
      .from('relationship_members')
      .select('relationship_id')
      .eq('user_id', uid)
      .maybeSingle();

    if (memberError) throw memberError;

    console.log('DATA MEMBER:', member);

    if (!member) {
      setRelationship(null);
      return;
    }

    // Mengambil data ruang berdua
    const { data: rel, error: relError } = await supabase
      .from('relationships')
      .select('*')
      .eq('id', member.relationship_id)
      .single();

    if (relError) throw relError;

    console.log('DATA RELATIONSHIP:', rel);

    setRelationship(rel);
    await loadMusicTracks(rel.id);

    // Mengambil seluruh konten aplikasi
    const [l, m, j, s] = await Promise.all([
      supabase.from('letters').select('*')
        .eq('relationship_id', rel.id)
        .order('created_at', { ascending: false }),

      supabase.from('moments').select('*')
        .eq('relationship_id', rel.id)
        .order('created_at', { ascending: false }),

      supabase.from('journey').select('*')
        .eq('relationship_id', rel.id)
        .order('created_at', { ascending: false }),

      supabase.from('surprises').select('*')
        .eq('relationship_id', rel.id)
        .order('created_at', { ascending: false })
    ]);

   // Membuat URL baru untuk foto dari Supabase Storage
async function getMediaUrl(path) {
  if (!path) return null;

  // Jika sudah berupa URL lengkap, gunakan URL tersebut
  if (path.startsWith('http')) return path;

  const { data, error } = await supabase.storage
    .from('memories')
    .createSignedUrl(path, 3600);

  if (error) {
    console.error('Gagal membuat URL foto:', error);
    return null;
  }

  return data.signedUrl;
}

// Memperbarui URL seluruh foto Our Moments
const momentsWithUrls = await Promise.all(
  (m.data || []).map(async item => ({
    ...item,
    image_url: await getMediaUrl(item.image_url)
  }))
);

// Memperbarui URL media Little Surprises
const surprisesWithUrls = await Promise.all(
  (s.data || []).map(async item => ({
    ...item,
    media_url: await getMediaUrl(item.media_url)
  }))
);

setLetters(l.data || []);
setMoments(momentsWithUrls);
setJourney(j.data || []);
setSurprises(surprisesWithUrls);

  } catch (error) {
    console.error('LOAD DATA ERROR:', error);
    notify(error.message || 'Gagal mengambil data aplikasi.');
  } finally {
    setLoading(false);
  }
}
async function loadMusicTracks(relationshipId) {
  if (!supabase || !relationshipId) return;

  try {
    const { data, error } = await supabase
      .from('music_tracks')
      .select('*')
      .eq('relationship_id', relationshipId)
      .order('sort_order', { ascending: true });

    if (error) throw error;

    const tracksWithUrls = await Promise.all(
      (data || []).map(async (track) => {
        const { data: signed, error: signedError } =
          await supabase.storage
            .from('music')
            .createSignedUrl(track.storage_path, 3600);

        if (signedError) {
          console.error('Gagal membuat URL lagu:', signedError);
          return { ...track, audio_url: null };
        }

        return {
          ...track,
          audio_url: signed.signedUrl
        };
      })
    );

    setMusicTracks(tracksWithUrls);
  } catch (error) {
    console.error('Gagal mengambil daftar lagu:', error);
    notify('Gagal memuat daftar lagu.');
  }
}
async function uploadMusicTrack(file, title, artist) {
  if (!relationship || !session?.user) {
    notify('Hubungkan akun ke ruang berdua terlebih dahulu.');
    return;
  }

  if (!file) {
    notify('Pilih file lagu terlebih dahulu.');
    return;
  }

  setMusicLoading(true);

  try {
    const extension = file.name.split('.').pop();
    const filePath = `${relationship.id}/${session.user.id}/${crypto.randomUUID()}.${extension}`;

    const { error: uploadError } = await supabase.storage
      .from('music')
      .upload(filePath, file);

    if (uploadError) throw uploadError;

    const { error: insertError } = await supabase
      .from('music_tracks')
      .insert({
        relationship_id: relationship.id,
        created_by: session.user.id,
        title: title || file.name,
        artist: artist || 'Unknown Artist',
        storage_path: filePath,
        sort_order: musicTracks.length
      });

    if (insertError) throw insertError;

    await loadMusicTracks(relationship.id);
    notify('Lagu berhasil ditambahkan!');
  } catch (error) {
    console.error('Gagal mengunggah lagu:', error);
    notify('Lagu gagal ditambahkan.');
  } finally {
    setMusicLoading(false);
  }
}
async function editMusicTrack(trackId, title, artist) {
  if (!supabase || !relationship) return;

  try {
    const { error } = await supabase
      .from('music_tracks')
      .update({
        title: title,
        artist: artist
      })
      .eq('id', trackId)
      .eq('relationship_id', relationship.id);

    if (error) throw error;

    await loadMusicTracks(relationship.id);
    notify('Informasi lagu berhasil diperbarui!');
  } catch (error) {
    console.error('Gagal mengedit lagu:', error);
    notify('Gagal mengedit lagu.');
  }
}

async function deleteMusicTrack(track) {
  if (!supabase || !relationship) return;

  const confirmed = window.confirm(
    `Yakin ingin menghapus lagu "${track.title}"?`
  );

  if (!confirmed) return;

  try {
    if (currentTrack?.id === track.id) {
      audioRef.current?.pause();
      audioRef.current.src = '';
      setCurrentTrack(null);
      setIsPlaying(false);
    }

    const { error } = await supabase
      .from('music_tracks')
      .delete()
      .eq('id', track.id)
      .eq('relationship_id', relationship.id);

    if (error) throw error;

    const { error: storageError } = await supabase.storage
      .from('music')
      .remove([track.storage_path]);

    if (storageError) {
      console.error('Gagal menghapus file audio:', storageError);
    }

    await loadMusicTracks(relationship.id);
    notify('Lagu berhasil dihapus!');
  } catch (error) {
    console.error('Gagal menghapus lagu:', error);
    notify('Gagal menghapus lagu.');
  }
}
function playMusicTrack(track) {
  if (!track || !track.audio_url) {
    notify('Lagu tidak dapat diputar.');
    return;
  }

  setCurrentTrack(track);
  setIsPlaying(true);

  if (audioRef.current) {
    audioRef.current.src = track.audio_url;
    audioRef.current.play().catch((error) => {
      console.error('Audio gagal diputar:', error);
      setIsPlaying(false);
      notify('Tekan tombol play untuk memulai musik.');
    });
  }
}

function toggleMusic() {
  if (!audioRef.current) return;

  if (audioRef.current.paused) {
    audioRef.current.play()
      .then(() => setIsPlaying(true))
      .catch(() => notify('Musik belum dapat diputar.'));
  } else {
    audioRef.current.pause();
    setIsPlaying(false);
  }
}
function playNextTrack() {
  if (!musicTracks.length) return;

  const currentIndex = musicTracks.findIndex(
    (track) => track.id === currentTrack?.id
  );

  const nextIndex = (currentIndex + 1) % musicTracks.length;

  playMusicTrack(musicTracks[nextIndex]);
}

function playPreviousTrack() {
  if (!musicTracks.length) return;

  const currentIndex = musicTracks.findIndex(
    (track) => track.id === currentTrack?.id
  );

  const previousIndex =
    (currentIndex - 1 + musicTracks.length) % musicTracks.length;

  playMusicTrack(musicTracks[previousIndex]);
}
async function auth(e) {
  e.preventDefault();

  if (!supabase) return;

  if (!email || !password) return;

  setLoading(true);

  try {
    let result;

    if (authMode === 'signup') {
      // Membuat akun baru
      result = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: {
            display_name: displayName.trim()
          }
        }
      });

      if (result.error) throw result.error;

      // Jika belum mendapat sesi, coba login otomatis
      if (!result.data.session) {
        result = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password
        });

        if (result.error) throw result.error;
      }
    } else {
      // Login akun yang sudah terdaftar
      result = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password
      });

      if (result.error) throw result.error;
    }

    // Pastikan sesi login tersimpan di aplikasi
    if (result.data.session) {
      setSession(result.data.session);
    }

  } catch (error) {
    console.error('Auth error:', error);
    notify(error.message || 'Proses akun gagal.');
  } finally {
    setLoading(false);
  }
}

 async function signOut(){await supabase?.auth.signOut();setSession(null);}
 function notify(t){setToast(t);setTimeout(()=>setToast(''),3500);}



async function saveItem(table, values, editId = null) {
  if (demo) {
    notify('Mode pratinjau: hubungkan Supabase untuk menyimpan permanen.');
    setModal(null);
    setEditingItem(null);
    return;
  }

  if (!relationship || !session) {
    notify('Hubungkan akun ke ruang berdua terlebih dahulu.');
    return;
  }

  try {
    let imagePath = null;

    // Upload foto atau video baru jika dipilih
    if (
      (table === 'moments' || table === 'surprises') &&
      values.imageFile
    ) {
      const file = values.imageFile;
      const isImage = file.type.startsWith('image/');
      const isVideo = file.type.startsWith('video/');

      if (!isImage && !isVideo) {
        notify('File harus berupa foto atau video.');
        return;
      }

      const maxSize = isVideo
        ? 50 * 1024 * 1024
        : 10 * 1024 * 1024;

      if (file.size > maxSize) {
        notify(isVideo
          ? 'Ukuran video maksimal 50 MB.'
          : 'Ukuran foto maksimal 10 MB.'
        );
        return;
      }

      const extension = file.name.split('.').pop().toLowerCase();

      imagePath = `${relationship.id}/${session.user.id}/${crypto.randomUUID()}.${extension}`;

      const { error: uploadError } = await supabase.storage
        .from('memories')
        .upload(imagePath, file, {
          contentType: file.type,
          upsert: false
        });

      if (uploadError) throw uploadError;
    }

    const payload = { ...values };
    delete payload.imageFile;

    if (imagePath && table === 'moments') {
      payload.image_url = imagePath;
    }

    if (imagePath && table === 'surprises') {
      payload.media_url = imagePath;
      payload.media_type = values.imageFile.type.startsWith('video/')
        ? 'video'
        : 'image';
    }

    let result;

    if (editId) {
      // Memperbarui konten milik pengguna yang sedang login
      result = await supabase
        .from(table)
        .update(payload)
        .eq('id', editId)
        .eq('created_by', session.user.id)
        .select()
        .single();
    } else {
      // Membuat konten baru
      result = await supabase
        .from(table)
        .insert({
          ...payload,
          ...(table === 'surprises' && {
            sender_name:
              profile?.display_name ||
              session.user.user_metadata?.display_name ||
              'Pengirim'
          }),
          relationship_id: relationship.id,
          created_by: session.user.id
        })
        .select()
        .single();
    }

    if (result.error) throw result.error;

    let savedData = result.data;

    // Membuat URL sementara untuk media privat
    if (imagePath) {
      const { data: signed, error: signedError } = await supabase.storage
        .from('memories')
        .createSignedUrl(imagePath, 3600);

      if (signedError) throw signedError;

      savedData = table === 'surprises'
        ? { ...savedData, media_url: signed.signedUrl }
        : { ...savedData, image_url: signed.signedUrl };
    }

    // Memperbarui tampilan tanpa memuat ulang halaman
    const updateList = (setter) => {
      setter(old => editId
        ? old.map(item => item.id === editId ? savedData : item)
        : [savedData, ...old]
      );
    };

    if (table === 'letters') updateList(setLetters);
    if (table === 'moments') updateList(setMoments);
    if (table === 'journey') updateList(setJourney);
    if (table === 'surprises') updateList(setSurprises);

    setModal(null);
    setEditingItem(null);

    notify(editId
      ? 'Perubahan berhasil disimpan ♡'
      : 'Tersimpan di universe kalian ♡'
    );

  } catch (error) {
    console.error('Save error:', error);
    notify(error.message || 'Gagal menyimpan data.');
  }
}

// Fungsi menghapus konten
async function deleteItem(table, id) {
  if (!supabase || !session) return;

  const confirmed = window.confirm(
    'Apakah kamu yakin ingin menghapus konten ini? Tindakan ini tidak dapat dibatalkan.'
  );

  if (!confirmed) return;

  try {
    const { error } = await supabase
      .from(table)
      .delete()
      .eq('id', id)
      .eq('created_by', session.user.id);

    if (error) throw error;

    if (table === 'letters') {
      setLetters(old => old.filter(item => item.id !== id));
    }

    if (table === 'moments') {
      setMoments(old => old.filter(item => item.id !== id));
    }

    if (table === 'journey') {
      setJourney(old => old.filter(item => item.id !== id));
    }

    if (table === 'surprises') {
      setSurprises(old => old.filter(item => item.id !== id));
    }

    notify('Konten berhasil dihapus ♡');

  } catch (error) {
    console.error('Delete error:', error);
    notify(error.message || 'Gagal menghapus konten.');
  }
}


 const name=profile?.display_name||session?.user?.user_metadata?.display_name||'Fathir & Sella';
 if(!session&&!demo)return <div className="auth-shell"><div className="auth-card"><Brand/><p className="eyebrow">YOUR PRIVATE LITTLE WORLD</p><h1>{authMode==='login'?'Senang melihatmu kembali.':'Mulai cerita kalian.'}</h1><p className="muted">Masuk ke ruang kecil yang hanya milik kalian berdua.</p><form onSubmit={auth}><label>Nama panggilan {authMode==='signup'&&<input required value={displayName} onChange={e=>setDisplayName(e.target.value)} placeholder="Nama kamu"/>}</label><label>Email<input type="email" required value={email} onChange={e=>setEmail(e.target.value)} placeholder="kamu@email.com"/></label><label>Password<input type="password" minLength="8" required value={password} onChange={e=>setPassword(e.target.value)} placeholder="Minimal 8 karakter"/></label><button className="primary wide" disabled={loading}>{loading?'Tunggu…':authMode==='login'?'Masuk ♡':'Buat akun ♡'}</button></form><button className="text-button" onClick={()=>setAuthMode(authMode==='login'?'signup':'login')}>{authMode==='login'?'Belum punya akun? Daftar':'Sudah punya akun? Masuk'}</button></div>{toast&&<div className="toast">{toast}</div>}</div>;
 const content={
  home:<Home
    name={name}
    onOpen={()=>setPage('letters')}
    onAdd={()=>setModal('letter')}
    onMoment={()=>setModal('moment')}
  />,

  letters:<Letters
  items={letters}
  onAdd={()=>{setEditingItem(null);setModal('letter')}}
  onEdit={(item)=>{setEditingItem({table:'letters',...item});setModal('letter')}}
  onDelete={(id)=>deleteItem('letters',id)}
  session={session}
/>,

moments:<Moments
  items={moments}
  onAdd={()=>{setEditingItem(null);setModal('moment')}}
  onEdit={(item)=>{setEditingItem({table:'moments',...item});setModal('moment')}}
  onDelete={(id)=>deleteItem('moments',id)}
  session={session}
/>,

journey:<Journey
  items={journey}
  onAdd={()=>{setEditingItem(null);setModal('journey')}}
  onEdit={(item)=>{setEditingItem({table:'journey',...item});setModal('journey')}}
  onDelete={(id)=>deleteItem('journey',id)}
  session={session}/>,
  
surprises:<Surprises
  items={surprises}
  onAdd={()=>{
    setEditingItem(null);
    setModal('surprise');
  }}
  onEdit={(item)=>{
    setEditingItem({table:'surprises',...item});
    setModal('surprise');
  }}
  onDelete={(id)=>deleteItem('surprises',id)}
  session={session}
  relationship={relationship}
  profile={profile}
/>,
};

 if(session && !relationship && !demo) return <RelationshipSetup signOut={signOut} notify={notify} refresh={loadData} toast={toast}/>;

 return <div className="app">
  <audio
    ref={audioRef}
    onEnded={playNextTrack}
    onPlay={() => setIsPlaying(true)}
    onPause={() => setIsPlaying(false)}
  />

  <header className="topbar"><Brand/><div className="top-actions">
<div style={{display:'flex', alignItems:'center', gap:8}}>
  <button
    className="icon-btn"
    onClick={() => setShowMusicLibrary(true)}
    title="Music Library"
  >
    <Music2 size={18}/>
  </button>

  <button
    className="icon-btn"
    onClick={() => {
      if (!currentTrack && musicTracks.length > 0) {
        playMusicTrack(musicTracks[0]);
      } else {
        toggleMusic();
      }
    }}
    title={isPlaying ? 'Pause Music' : 'Play Music'}
  >
    {isPlaying ? 'Ⅱ' : '▶'}
  </button>
</div>
{session&&<button className="icon-btn" onClick={signOut} title="Keluar"><LogOut size={18}/></button>}</div></header>
 <main><AnimatePresence mode="wait"><motion.div key={page} initial={{opacity:0,y:12}} animate={{opacity:1,y:0}} exit={{opacity:0,y:-8}} transition={{duration:.25}}>{content[page]}</motion.div></AnimatePresence></main>
 <nav className="bottom-nav">{nav.map(({id,label,Icon})=><button key={id} className={page===id?'selected':''} onClick={()=>setPage(id)}><Icon size={19}/><span>{label}</span></button>)}</nav>
 {showMusicLibrary && (
  <MusicLibrary
    tracks={musicTracks}
    currentTrack={currentTrack}
    isPlaying={isPlaying}
    loading={musicLoading}
    onClose={() => setShowMusicLibrary(false)}
    onUpload={uploadMusicTrack}
    onPlay={playMusicTrack}
    onToggle={toggleMusic}
    onNext={playNextTrack}
onPrevious={playPreviousTrack}
onEdit={editMusicTrack}
onDelete={deleteMusicTrack}
/>
)}
{modal&&<Modal
  type={modal}
  close={()=>{
    setModal(null);
    setEditingItem(null);
  }}
  save={saveItem}
  senderName={name}
  initialData={editingItem}
  editId={editingItem?.id}
/>}
{toast&&<div className="toast">{toast}</div>}
 {demo&&<div className="demo-note"><LockKeyhole size={14}/> Mode pratinjau · data belum tersimpan ke server</div>}
 </div>;
}
function MusicLibrary({
  tracks,
  currentTrack,
  isPlaying,
  loading,
  onClose,
  onUpload,
  onPlay,
  onToggle,
  onNext,
  onPrevious,
  onEdit,
  onDelete
}) {
  const [file, setFile] = useState(null);
  const [title, setTitle] = useState('');
  const [artist, setArtist] = useState('');
  const [editingTrack, setEditingTrack] = useState(null);

  async function handleUpload(e) {
    e.preventDefault();

    if (!file) return;

    await onUpload(file, title, artist);

    setFile(null);
    setTitle('');
    setArtist('');
    e.target.reset();
  }
function startEdit(track) {
  setEditingTrack(track);
  setTitle(track.title);
  setArtist(track.artist);
}

async function handleEdit(e) {
  e.preventDefault();

  if (!editingTrack) return;

  await onEdit(editingTrack.id, title, artist);

  setEditingTrack(null);
  setTitle('');
  setArtist('');
}
  return (
    <div className="music-library">
      <div className="music-header">
        <div>
          <p className="eyebrow">YOUR SHARED PLAYLIST</p>
          <h2>Our Music ♡</h2>
          <p>Lagu-lagu yang menjadi bagian cerita kita.</p>
        </div>

        <button onClick={onClose}>✕</button>
      </div>

      <form onSubmit={handleUpload} className="music-upload">
        <h3>Tambahkan lagu</h3>

        <input
          type="file"
          accept="audio/*"
          required
          onChange={e => setFile(e.target.files[0])}
        />

        <input
          type="text"
          placeholder="Judul lagu"
          value={title}
          onChange={e => setTitle(e.target.value)}
        />

        <input
          type="text"
          placeholder="Nama penyanyi"
          value={artist}
          onChange={e => setArtist(e.target.value)}
        />

        <button type="submit" disabled={loading || !file}>
          {loading ? 'Mengunggah...' : '+ Tambahkan lagu'}
        </button>
      </form>

      <div className="music-list">
        <h3>Daftar lagu ({tracks.length})</h3>

        {tracks.length === 0 ? (
          <p>Belum ada lagu. Tambahkan lagu pertama kalian ♡</p>
        ) : (
          tracks.map(track => (
  <div className="music-track" key={track.id}>
    <div>
      <b>{track.title}</b>
      <small>{track.artist}</small>

      {editingTrack?.id === track.id && (
        <form onSubmit={handleEdit}>
          <input
            type="text"
            value={title}
            onChange={e => setTitle(e.target.value)}
            placeholder="Judul lagu"
            required
          />

          <input
            type="text"
            value={artist}
            onChange={e => setArtist(e.target.value)}
            placeholder="Nama penyanyi"
            required
          />

          <button type="submit">Simpan perubahan</button>

          <button
            type="button"
            onClick={() => {
              setEditingTrack(null);
              setTitle('');
              setArtist('');
            }}
          >
            Batal
          </button>
        </form>
      )}
    </div>

    <div style={{display:'flex', gap:6, flexWrap:'wrap'}}>
      <button onClick={() => onPlay(track)}>
        {currentTrack?.id === track.id && isPlaying
          ? 'Sedang diputar'
          : '▶ Putar'}
      </button>

      <button onClick={() => startEdit(track)}>
        Edit
      </button>

      <button onClick={() => onDelete(track)}>
        Hapus
      </button>
    </div>
  </div>
))
        )}
      </div>

      <div className="music-player">
        <p>{currentTrack?.title || 'Belum ada lagu diputar'}</p>

        <button onClick={onPrevious}>⏮</button>
        <button onClick={onToggle}>
          {isPlaying ? '⏸' : '▶'}
        </button>
        <button onClick={onNext}>⏭</button>
      </div>
    </div>
  );
}
function RelationshipSetup({signOut,notify,refresh,toast}){const [mode,setMode]=useState('create'),[code,setCode]=useState(''),[busy,setBusy]=useState(false),[invite,setInvite]=useState('');async function submit(e){e.preventDefault();setBusy(true);const result=mode==='create'?await supabase.rpc('create_relationship',{p_name:'Our Little Universe',p_anniversary:'2024-11-21'}):await supabase.rpc('join_relationship',{p_invite_code:code});setBusy(false);if(result.error){notify(result.error.message);return;}if(mode==='create'){const row=Array.isArray(result.data)?result.data[0]:result.data;setInvite(row?.invite_code||'');notify('Ruang kalian berhasil dibuat ♡');}else {
  notify('Berhasil bergabung ke ruang berdua ♡');
  await refresh();
}}return <div className="auth-shell"><div className="auth-card"><Brand/><p className="eyebrow">JUST THE TWO OF YOU</p><h1>Hubungkan semesta kalian.</h1><p className="muted">Buat ruang baru, lalu bagikan kode undangan kepada pasangan. Atau masukkan kode yang pasangan berikan.</p>{invite?<><p className="eyebrow">YOUR PRIVATE INVITE CODE</p><h2 style={{letterSpacing:4,color:'#bd7891',textAlign:'center'}}>{invite}</h2><p className="muted">Bagikan kode ini secara pribadi kepada pasangan. Setelah ia bergabung, ruang kalian siap digunakan.</p><button className="primary wide" onClick={()=>navigator.clipboard?.writeText(invite).then(()=>notify('Kode undangan disalin.')).catch(()=>notify('Salin kode undangan secara manual.'))}>Salin kode undangan</button><button className="text-button" onClick={refresh}>Saya sudah mengundang pasangan · Muat ulang</button></>:<><div className="auth-tabs"><button className={mode==='create'?'on':''} onClick={()=>setMode('create')}>Buat ruang</button><button className={mode==='join'?'on':''} onClick={()=>setMode('join')}>Gabung ruang</button></div><form onSubmit={submit}>{mode==='join'&&<label>Kode undangan pasangan<input required value={code} onChange={e=>setCode(e.target.value.toUpperCase())} placeholder="Contoh: A1B2C3D4"/></label>}<button className="primary wide" disabled={busy}>{busy?'Memproses…':mode==='create'?'Buat Our Little Universe ♡':'Gabung ke ruang ♡'}</button></form></>}<button className="text-button" onClick={signOut}>Keluar dari akun</button></div>{toast&&<div className="toast">{toast}</div>}</div>}
function Brand(){return <div className="brand"><span className="brand-heart">♡</span><span>our little <i>universe</i></span></div>}
function Home({name,onOpen,onAdd,onMoment}){return <div className="home-page"><div className="hero"><div className="floating f1">♡</div><div className="floating f2">✧</div><p className="eyebrow">A LITTLE SPACE FOR TWO HEARTS</p><h1>Hello, <i>my love.</i></h1><p className="hero-sub">Selamat datang di semesta kecil kita.</p><div className="hero-art"><div className="sun">☼</div><div className="flower flower-a">✿</div><div className="envelope"><span>♡</span></div><div className="flower flower-b">✿</div></div></div>
 <section className="anniversary-card">
  <div>
    <span className="eyebrow">OUR STORY BEGAN</span>
    <h2>Maret 2026</h2>
    <p>akan terus kita tulis bersama selamanya.</p>
  </div>

  <div className="day-count">
    <strong>{monthsTogether()}</strong>
    <span>bulan bersama</span>
  </div>
</section>
 <section className="section-heading"><div><p className="eyebrow">A NOTE FOR TODAY</p><h2>Untuk kamu ♡</h2></div><Sparkles size={22}/></section><button className="letter-feature" onClick={onOpen}><span className="mini-envelope">✉</span><span><b>Ada banyak hal yang ingin kusampaikan…</b><small>Buka surat spesialmu</small></span><ArrowRight size={18}/></button>
 <section className="section-heading"><div><p className="eyebrow">MAKE A MEMORY</p><h2>Tambahkan cerita baru</h2></div></section><div className="quick-grid"><button onClick={onAdd}><Mail/><b>Tulis surat</b><small>Ungkapkan isi hati</small></button><button onClick={onMoment}><Camera/><b>Simpan momen</b><small>Abadikan kenangan</small></button></div><p className="footer-note">Made with love, just for us <span>♡</span></p></div>}

function Letters({items,onAdd,onEdit,onDelete,session}) {
  return (
    <section className="inner-page">
      <PageTitle
        eyebrow="WORDS FROM THE HEART"
        title="Love letters"
        sub="Hal-hal yang mungkin sulit diucapkan, kita simpan di sini."
        action={onAdd}
      />

      {items.length ? items.map((x,i) => (
        <article className="letter-card" key={x.id}>
          <div className="letter-top">
            <span>✉</span>
            <small>{new Date(x.created_at).toLocaleDateString('id-ID',{day:'numeric',month:'long',year:'numeric'})}</small>
          </div>
          <h3>{x.title}</h3>
          <p>{x.body}</p>
          <small className="signature">with love, {x.sender_name||'us'} ♡</small>

          {x.created_by === session?.user?.id && (
            <div className="content-actions">
              <button onClick={()=>onEdit(x)}>Edit</button>
              <button onClick={()=>onDelete(x.id)}>Hapus</button>
            </div>
          )}
        </article>
      )) : (
        <Empty text="Belum ada surat. Tulis surat pertama kalian."/>
      )}
    </section>
  );
}

function Moments({items,onAdd,onEdit,onDelete,session}) {
  const [openedMoment, setOpenedMoment] = useState(null);
  const [activeMenu, setActiveMenu] = useState(null);

  return (
    <section className="inner-page">
      <PageTitle
        eyebrow="LITTLE PIECES OF FOREVER"
        title="Our moments"
        sub="Satu foto, seribu cerita yang ingin diingat."
        action={onAdd}
      />

      {items.length ? (
        <div className="memory-grid">
          {[...items]
            .sort((a,b) =>
              (b.moment_date || '').localeCompare(a.moment_date || '')
            )
            .map(x => (
              <article
                className="memory-card"
                key={x.id}
                onClick={() => setOpenedMoment(x)}
                style={{cursor:'pointer'}}
              >
                {x.image_url && (
                  <img src={x.image_url} alt={x.title}/>
                )}

                <div>
                  <small>{x.moment_date || ''}</small>
                  <h3>{x.title}</h3>
                  <p>{x.description}</p>

{x.created_by === session?.user?.id && (
  <div
    className="content-actions"
    style={{
      position:'relative',
      display:'flex',
      justifyContent:'flex-end',
      pointerEvents:'auto'
    }}
    onClick={(e)=>e.stopPropagation()}
  >
    <button
      type="button"
      onClick={()=>{
        setActiveMenu(activeMenu === x.id ? null : x.id);
      }}
      style={{
        border:0,
        background:'transparent',
        color:'#9B5D76',
        fontSize:23,
        cursor:'pointer',
        padding:'2px 10px'
      }}
    >
      ⋮
    </button>

    {activeMenu === x.id && (
      <div
        style={{
        position:'absolute',
right:0,
bottom:'100%',
zIndex:999,
          background:'#FFFCF8',
          border:'1px solid #EBD9DE',
          borderRadius:8,
          padding:5,
          minWidth:100,
          boxShadow:'0 4px 12px rgba(120,70,90,0.12)'
        }}
      >
        <button
          type="button"
          onClick={()=>{
            setActiveMenu(null);
            onEdit(x);
          }}
          style={{
            display:'block',
            width:'100%',
            border:0,
            background:'transparent',
            color:'#9B5D76',
            padding:'9px',
            textAlign:'left',
            cursor:'pointer'
          }}
        >
          Edit
        </button>

        <button
          type="button"
          onClick={()=>{
            setActiveMenu(null);
            onDelete(x.id);
          }}
          style={{
            display:'block',
            width:'100%',
            border:0,
            background:'transparent',
            color:'#C45B68',
            padding:'9px',
            textAlign:'left',
            cursor:'pointer'
          }}
        >
          Hapus
        </button>
      </div>
    )}
  </div>
)}
                </div>
              </article>
            ))}
        </div>
      ) : (
        <Empty text="Belum ada foto atau cerita yang disimpan."/>
      )}

      {openedMoment && (
        <div style={{
          position:'fixed',
          inset:0,
          zIndex:9999,
          background:'#F9F1F3',
          overflowY:'auto',
          color:'#684653'
        }}>
          <div style={{
            minHeight:'100%',
            maxWidth:850,
            margin:'auto',
            padding:'20px 22px 50px'
          }}>
            <button
              onClick={()=>setOpenedMoment(null)}
              style={{
                border:0,
                background:'transparent',
                color:'#9B5D76',
                fontSize:16,
                cursor:'pointer',
                padding:'10px 0'
              }}
            >
              ← Kembali
            </button>

            <div style={{
              background:'#FFFCF8',
              border:'1px solid #EBD9DE',
              borderRadius:12,
              padding:'35px 25px',
              marginTop:15,
              boxShadow:'0 10px 35px rgba(120,70,90,0.08)',
              textAlign:'center'
            }}>
              <div style={{fontSize:27,color:'#C27D98'}}>
                ✿ ♡ ✿
              </div>

              <p style={{
                fontSize:10,
                letterSpacing:3,
                color:'#B77B91'
              }}>
                A LITTLE MOMENT FOR YOU
              </p>

              <h1 style={{
                fontFamily:'Georgia,serif',
                fontWeight:500,
                fontSize:30,
                color:'#9B5D76',
                margin:'20px 0'
              }}>
                {openedMoment.title}
              </h1>

              {openedMoment.image_url && (
                <img
                  src={openedMoment.image_url}
                  alt={openedMoment.title}
                  style={{
                    width:'100%',
                    maxHeight:480,
                    objectFit:'contain',
                    borderRadius:8,
                    marginBottom:22
                  }}
                />
              )}

              <p style={{
                textAlign:'left',
                fontFamily:'Georgia,serif',
                fontSize:17,
                lineHeight:1.9,
                whiteSpace:'pre-wrap'
              }}>
                {openedMoment.description}
              </p>

              <div style={{
                borderTop:'1px solid #EBD9DE',
                marginTop:30,
                paddingTop:20
              }}>
                <p style={{
                  fontStyle:'italic',
                  color:'#B77B91'
                }}>
                  A moment to remember,
                </p>

                <h3 style={{
                  fontFamily:'Georgia,serif',
                  color:'#9B5D76',
                  fontWeight:500
                }}>
                  {openedMoment.moment_date || ''} ♡
                </h3>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

function Journey({items,onAdd,onEdit,onDelete,session}) {
  return (
    <section className="inner-page">
      <PageTitle
        eyebrow="EVERY CHAPTER MATTERS"
        title="Our journey"
        sub="Perjalanan kecil yang membentuk cerita kita."
        action={onAdd}
      />

      <div className="timeline">
        <div className="timeline-item">
          <span className="timeline-dot">♡</span>
          <small>21 NOVEMBER 2024</small>
          <h3>The beginning of us</h3>
          <p>Hari pertama dari banyak cerita yang akan datang.</p>
        </div>

        {items.map(x => (
          <div className="timeline-item" key={x.id}>
            <span className="timeline-dot">✧</span>
            <small>{x.event_date}</small>
            <h3>{x.title}</h3>
            <p>{x.description}</p>

            {x.created_by === session?.user?.id && (
              <div className="content-actions">
                <button onClick={()=>onEdit(x)}>Edit</button>
                <button onClick={()=>onDelete(x.id)}>Hapus</button>
              </div>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}



function Surprises({items,onAdd,onEdit,onDelete,session,relationship,profile}) {
  const [opened,setOpened] = useState(null);
  const [revealed,setRevealed] = useState(false);
  const [reactions,setReactions] = useState([]);
  const [comments,setComments] = useState([]);
  const [commentText,setCommentText] = useState('');
  const [sending,setSending] = useState(false);
  const [activeMenu,setActiveMenu] = useState(null);
  const [activeCommentMenu,setActiveCommentMenu] = useState(null);
  const [editingCommentId,setEditingCommentId] = useState(null);

  const reactionOptions = ['❤️','🥺','😘','🫂','😍','✨'];

  async function openSurprise(item) {
    setRevealed(false);
    setCommentText('');

    let surprise = {...item};

    if (surprise.media_url && !surprise.media_url.startsWith('http')) {
      const {data,error} = await supabase.storage
        .from('memories')
        .createSignedUrl(surprise.media_url,3600);

      if (error) {
        console.error(error);
        return;
      }

      surprise.media_url = data.signedUrl;
    }

    setOpened(surprise);

    const [r,c] = await Promise.all([
      supabase.from('surprise_reactions')
        .select('*')
        .eq('surprise_id',item.id),

      supabase.from('surprise_comments')
        .select('*')
        .eq('surprise_id',item.id)
        .order('created_at',{ascending:true})
    ]);

    if (r.error) console.error(r.error);
    if (c.error) console.error(c.error);

    setReactions(r.data || []);
    setComments(c.data || []);

    setTimeout(()=>setRevealed(true),1200);
  }

  function closeSurprise() {
    setOpened(null);
    setRevealed(false);
    setReactions([]);
    setComments([]);
  }

  async function chooseReaction(reaction) {
    if (!opened || !session || !relationship) return;

    const existing = reactions.find(
      x=>x.user_id===session.user.id
    );

    let result;

    if (existing?.reaction === reaction) {
      result = await supabase
        .from('surprise_reactions')
        .delete()
        .eq('id',existing.id);
    } else {
      result = await supabase
        .from('surprise_reactions')
        .upsert({
          surprise_id:opened.id,
          relationship_id:relationship.id,
          user_id:session.user.id,
          reaction
        },{onConflict:'surprise_id,user_id'});
    }

    if (result.error) {
      alert(result.error.message);
      return;
    }

    const {data} = await supabase
      .from('surprise_reactions')
      .select('*')
      .eq('surprise_id',opened.id);

    setReactions(data || []);
  }


async function sendComment(e) {
  e.preventDefault();

  if (!commentText.trim() || !opened) return;

  setSending(true);

  try {
    let result;

    if (editingCommentId) {
      // Memperbarui komentar milik akun sendiri
      result = await supabase
        .from('surprise_comments')
        .update({
          message: commentText.trim()
        })
        .eq('id', editingCommentId)
        .eq('created_by', session.user.id)
        .select()
        .single();
    } else {
      // Menambahkan komentar baru
      result = await supabase
        .from('surprise_comments')
        .insert({
          surprise_id: opened.id,
          relationship_id: relationship.id,
          created_by: session.user.id,
          sender_name:
            profile?.display_name ||
            session.user.user_metadata?.display_name ||
            'Someone special',
          message: commentText.trim()
        })
        .select()
        .single();
    }

    if (result.error) throw result.error;

    if (editingCommentId) {
      setComments(old =>
        old.map(item =>
          item.id === editingCommentId ? result.data : item
        )
      );
    } else {
      setComments(old => [...old, result.data]);
    }

    setCommentText('');
    setEditingCommentId(null);
    setActiveCommentMenu(null);

  } catch (error) {
    console.error('Comment error:', error);
    alert(error.message || 'Gagal menyimpan komentar.');
  } finally {
    setSending(false);
  }
}

async function deleteComment(commentId) {
  const confirmed = window.confirm(
    'Yakin ingin menghapus komentar ini?'
  );

  if (!confirmed) return;

  try {
    const { error } = await supabase
      .from('surprise_comments')
      .delete()
      .eq('id', commentId)
      .eq('created_by', session.user.id);

    if (error) throw error;

    setComments(old =>
      old.filter(comment => comment.id !== commentId)
    );

    if (editingCommentId === commentId) {
      setEditingCommentId(null);
      setCommentText('');
    }

    setActiveCommentMenu(null);
    notify('Komentar berhasil dihapus ♡');

  } catch (error) {
    console.error('Delete comment error:', error);
    alert(error.message || 'Gagal menghapus komentar.');
  }
}

  return (
    <section className="inner-page">
      <PageTitle
        eyebrow="A LITTLE MAGIC FOR YOU"
        title="Little surprises"
        sub="Setiap kejutan menyimpan cerita dan rasa sayang."
        action={onAdd}
      />

      {items.length ? (
        <div className="surprise-list">
{items.map(x=>(
  <motion.article
    key={x.id}
    className="surprise-card"
    whileHover={{scale:1.02}}
    whileTap={{scale:0.98}}
    onClick={()=>openSurprise(x)}
    style={{
      cursor:'pointer',
      position:'relative'
    }}
  >
    <span style={{fontSize:38}}>💌</span>

    <div>
      <h3>{x.title}</h3>
      <p>Buka surat spesialmu ♡</p>
    </div>

    <span style={{
      marginLeft:'auto',
      color:'#BD7891'
    }}>♡</span>

    {x.created_by===session?.user?.id && (
      <div
        style={{
          position:'absolute',
          top:10,
          right:10
        }}
        onClick={e=>e.stopPropagation()}
      >
        <button
          type="button"
         onClick={e=>{
  e.stopPropagation();
  setActiveMenu(activeMenu===x.id?null:x.id);
}}
          style={{
            border:0,
            background:'transparent',
            color:'#9B5D76',
            fontSize:23,
            cursor:'pointer',
            padding:'3px 8px'
          }}
        >
          ⋮
        </button>

{activeMenu===x.id && (
  <div
    onClick={e=>e.stopPropagation()}
    style={{
      position:'absolute',
      right:38,
      top:5,
      display:'flex',
      flexDirection:'row',
      alignItems:'center',
      background:'#FFFCF8',
      border:'1px solid #EBD9DE',
      borderRadius:10,
      boxShadow:'0 5px 18px rgba(120,70,90,0.15)',
      zIndex:50,
      overflow:'hidden',
      whiteSpace:'nowrap'
    }}
  >
    <button
      type="button"
      onClick={e=>{
        e.stopPropagation();
        setActiveMenu(null);
        onEdit(x);
      }}
      style={{
        padding:'10px 13px',
        border:0,
        background:'transparent',
        color:'#9B5D76',
        cursor:'pointer'
      }}
    >
      ✏️ Edit
    </button>

    <button
      type="button"
      onClick={e=>{
        e.stopPropagation();
        setActiveMenu(null);
        onDelete(x.id);
      }}
      style={{
        padding:'10px 13px',
        border:0,
        borderLeft:'1px solid #EBD9DE',
        background:'transparent',
        color:'#C45D70',
        cursor:'pointer'
      }}
    >
      🗑️ Hapus
    </button>
  </div>
)}
      </div>
    )}
  </motion.article>
))}
        </div>
      ) : (
        <div className="surprise-empty">
          <div className="gift-illustration">💌</div>
          <h3>Something lovely is waiting…</h3>
          <p>Buat surat kejutan pertama kalian ♡</p>
        </div>
      )}

      <AnimatePresence>
        {opened && (
          <motion.div
            initial={{opacity:0}}
            animate={{opacity:1}}
            exit={{opacity:0}}
            style={{
              position:'fixed',
              inset:0,
              zIndex:9999,
              background:'#F9F1F3',
              overflowY:'auto',
              color:'#684653'
            }}
          >
            <div style={{
              minHeight:'100%',
              maxWidth:850,
              margin:'auto',
              padding:'20px 22px 50px'
            }}>
              <button
                onClick={closeSurprise}
                style={{
                  border:0,
                  background:'transparent',
                  color:'#9B5D76',
                  fontSize:16,
                  cursor:'pointer',
                  padding:'10px 0'
                }}
              >
                ← Kembali
              </button>

              {!revealed ? (
                <div style={{
                  minHeight:'75vh',
                  display:'flex',
                  flexDirection:'column',
                  alignItems:'center',
                  justifyContent:'center',
                  textAlign:'center'
                }}>
                  <motion.div
                    animate={{
                      scale:[1,1.15,1],
                      rotate:[0,-8,8,0]
                    }}
                    transition={{duration:1,repeat:Infinity}}
                    style={{fontSize:100}}
                  >
                    💌
                  </motion.div>
                  <h2 style={{fontFamily:'Georgia,serif',color:'#9B5D76'}}>
                    A letter just for you…
                  </h2>
                  <p>Open your heart ♡</p>
                </div>
              ) : (
                <>
                  <div style={{
                    background:'#FFFCF8',
                    border:'1px solid #EBD9DE',
                    borderRadius:12,
                    padding:'35px 25px',
                    marginTop:15,
                    boxShadow:'0 10px 35px rgba(120,70,90,0.08)',
                    textAlign:'center'
                  }}>
                    <div style={{fontSize:27,color:'#C27D98'}}>✿ ♡ ✿</div>
                    <p style={{
                      fontSize:10,
                      letterSpacing:3,
                      color:'#B77B91'
                    }}>
                      A LITTLE LETTER FOR YOU
                    </p>

                    <h1 style={{
                      fontFamily:'Georgia,serif',
                      fontWeight:500,
                      fontSize:30,
                      color:'#9B5D76',
                      margin:'20px 0'
                    }}>
                      {opened.title}
                    </h1>

                    {opened.media_url && opened.media_type==='image' && (
                      <img
                        src={opened.media_url}
                        alt={opened.title}
                        style={{
                          width:'100%',
                          maxHeight:480,
                          objectFit:'contain',
                          borderRadius:8,
                          marginBottom:22
                        }}
                      />
                    )}

                    {opened.media_url && opened.media_type==='video' && (
                      <video
                        src={opened.media_url}
                        controls
                        playsInline
                        style={{
                          width:'100%',
                          maxHeight:480,
                          borderRadius:8,
                          marginBottom:22
                        }}
                      />
                    )}

                    <p style={{
                      textAlign:'left',
                      fontFamily:'Georgia,serif',
                      fontSize:17,
                      lineHeight:1.9,
                      whiteSpace:'pre-wrap'
                    }}>
                      {opened.message}
                    </p>

                    <div style={{
                      borderTop:'1px solid #EBD9DE',
                      marginTop:30,
                      paddingTop:20
                    }}>
                      <p style={{fontStyle:'italic',color:'#B77B91'}}>
                        With love,
                      </p>
                      <h3 style={{
                        fontFamily:'Georgia,serif',
                        color:'#9B5D76',
                        fontWeight:500
                      }}>
                        {opened.sender_name || 'Someone special'} ♡
                      </h3>
                    </div>
                  </div>

                  <div style={{
                    background:'#FFFCF8',
                    borderRadius:12,
                    padding:22,
                    marginTop:18
                  }}>
                    <h3 style={{
                      fontFamily:'Georgia,serif',
                      color:'#9B5D76',
                      marginTop:0
                    }}>
                      How does it make you feel? ♡
                    </h3>

                    <div style={{
                      display:'flex',
                      flexWrap:'wrap',
                      gap:12
                    }}>
                      {reactionOptions.map(emoji=>{
                        const selected = reactions.some(
                          x=>x.user_id===session?.user?.id &&
                          x.reaction===emoji
                        );

                        const count = reactions.filter(
                          x=>x.reaction===emoji
                        ).length;

                        return (
                          <button
                            key={emoji}
                            onClick={()=>chooseReaction(emoji)}
                            style={{
                              border:selected?'2px solid #C27D98':'1px solid #EBD9DE',
                              background:selected?'#F8E3EB':'#FFF9F7',
                              borderRadius:25,
                              padding:'9px 15px',
                              fontSize:18,
                              cursor:'pointer'
                            }}
                          >
                            {emoji} {count>0?count:''}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div style={{
                    background:'#FFFCF8',
                    borderRadius:12,
                    padding:22,
                    marginTop:18
                  }}>
                    <h3 style={{
                      fontFamily:'Georgia,serif',
                      color:'#9B5D76',
                      marginTop:0
                    }}>
                      Little replies ♡
                    </h3>

                    {comments.length===0 && (
                      <p style={{color:'#A98C96',fontSize:14}}>
                        Belum ada balasan. Jadilah yang pertama!
                      </p>
                    )}


{comments.map(comment=>(
  <div
    key={comment.id}
    style={{
      background:'#F9F1F3',
      borderRadius:12,
      padding:13,
      marginBottom:12,
      position:'relative'
    }}
  >
    <b style={{color:'#9B5D76'}}>
      {comment.sender_name || 'Someone special'}
    </b>

    {comment.created_by===session?.user?.id && (
      <div style={{
        position:'absolute',
        top:7,
        right:8
      }}>
        <button
          type="button"
          onClick={()=>setActiveCommentMenu(
            activeCommentMenu===comment.id
              ? null
              : comment.id
          )}
          style={{
            border:0,
            background:'transparent',
            color:'#9B5D76',
            fontSize:22,
            cursor:'pointer'
          }}
        >
          ⋮
        </button>

        {activeCommentMenu===comment.id && (
          <div style={{
            position:'absolute',
            right:0,
            top:30,
            width:120,
            background:'#FFFCF8',
            border:'1px solid #EBD9DE',
            borderRadius:10,
            boxShadow:'0 5px 18px rgba(120,70,90,0.15)',
            zIndex:20,
            overflow:'hidden'
          }}>
            <button
              type="button"
              onClick={()=>{
                setEditingCommentId(comment.id);
                setCommentText(comment.message);
                setActiveCommentMenu(null);
              }}
              style={{
                display:'block',
                width:'100%',
                padding:11,
                border:0,
                background:'transparent',
                color:'#9B5D76',
                textAlign:'left',
                cursor:'pointer'
              }}
            >
              ✏️ Edit
            </button>

            <button
              type="button"
              onClick={()=>deleteComment(comment.id)}
              style={{
                display:'block',
                width:'100%',
                padding:11,
                border:0,
                borderTop:'1px solid #EBD9DE',
                background:'transparent',
                color:'#C45D70',
                textAlign:'left',
                cursor:'pointer'
              }}
            >
              🗑️ Hapus
            </button>
          </div>
        )}
      </div>
    )}

    <p style={{
      margin:'6px 0',
      whiteSpace:'pre-wrap',
      lineHeight:1.6
    }}>
      {comment.message}
    </p>

    <small style={{color:'#A98C96'}}>
      {new Date(comment.created_at).toLocaleString('id-ID')}
    </small>
  </div>
))}


                    <form onSubmit={sendComment}>
                      <textarea
                        value={commentText}
                        onChange={e=>setCommentText(e.target.value)}
                        placeholder={
  editingCommentId
    ? "Edit balasanmu di sini..."
    : "Tulis balasan manismu di sini..."
}
                        rows={3}
                        style={{
                          width:'100%',
                          boxSizing:'border-box',
                          border:'1px solid #EBD9DE',
                          borderRadius:12,
                          padding:13,
                          resize:'vertical',
                          font:'inherit',
                          background:'#FFF9F7'
                        }}
                      />

                      {editingCommentId && (
  <button
    type="button"
    onClick={()=>{
      setEditingCommentId(null);
      setCommentText('');
    }}
    style={{
      marginTop:10,
      marginRight:10,
      border:0,
      background:'transparent',
      color:'#9B5D76',
      cursor:'pointer'
    }}
  >
    Batal
  </button>
)}

<button
  className="primary"
  type="submit"
  disabled={sending || !commentText.trim()}
  style={{marginTop:10}}
>
  {sending
    ? 'Menyimpan...'
    : editingCommentId
    ? 'Simpan perubahan ♡'
    : 'Kirim balasan ♡'}
</button>
</form>
                  </div>
                </>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );}

function PageTitle({eyebrow,title,sub,action}){return <div className="page-title"><p className="eyebrow">{eyebrow}</p><h1>{title}</h1><p>{sub}</p><button className="primary" onClick={action}><Plus size={16}/> Tambah baru</button></div>}
function Empty({text}){return <div className="empty"><span>♡</span><p>{text}</p></div>}

function Modal({type,close,save,senderName,initialData,editId}){
const [title,setTitle]=useState(initialData?.title || '');

const [body,setBody]=useState(
  type==='surprise'
    ? initialData?.message || ''
    : type==='letter'
    ? initialData?.body || ''
    : initialData?.description || ''
);
  const [date,setDate]=useState(new Date().toISOString().slice(0,10));
  const [imageFile,setImageFile]=useState(null);
  const [imagePreview,setImagePreview]=useState('');

  const configs={
    letter:{
      heading:'Tulis surat untuknya',
      field:'Isi surat',
      table:'letters'
    },
    moment:{
      heading:'Simpan momen',
      field:'Ceritakan momen ini',
      table:'moments'
    },
    journey:{
      heading:'Tambahkan perjalanan',
      field:'Ceritakan peristiwa',
      table:'journey'
    },
    surprise:{
      heading:'Siapkan kejutan',
      field:'Pesan kejutan',
      table:'surprises'
    }
  };

  const c=configs[type];

  function submit(e){
    e.preventDefault();

    let values=type==='letter'
      ? {title,body,sender_name:senderName}
      : type==='moment'
      ? {title,description:body,moment_date:date,imageFile}
      : type==='journey'
      ? {title,description:body,event_date:date}
      : {title,message:body,imageFile};

    save(c.table,values,editId);
  }

  return (
    <div
      className="modal-backdrop"
      onMouseDown={e=>e.target===e.currentTarget&&close()}
    >
      <motion.div
        initial={{opacity:0,y:25,scale:.97}}
        animate={{opacity:1,y:0,scale:1}}
        className="modal"
      >
        <button className="close" onClick={close}>
          <X/>
        </button>

        <p className="eyebrow">
          A LITTLE SOMETHING FROM THE HEART
        </p>

        <h2>{editId?'Edit kejutan':'Siapkan kejutan'} ♡</h2>

        <form onSubmit={submit}>
          <label>
            Judul
            <input
              required
              value={title}
              onChange={e=>setTitle(e.target.value)}
              placeholder="Beri judul yang manis…"
            />
          </label>

          {type!=='letter'&&type!=='surprise'&&(
            <label>
              Tanggal
              <input
                type="date"
                value={date}
                onChange={e=>setDate(e.target.value)}
              />
            </label>
          )}

          {type==='moment'&&(
            <label>
              Pilih foto dari galeri (opsional)
              <input
                type="file"
                accept="image/*"
                onChange={e=>{
                  const file=e.target.files?.[0]||null;
                  setImageFile(file);
                  setImagePreview(
                    file?URL.createObjectURL(file):''
                  );
                }}
              />

              {imagePreview&&(
                <img
                  src={imagePreview}
                  alt="Pratinjau foto"
                  style={{
                    width:'100%',
                    maxHeight:260,
                    objectFit:'cover',
                    borderRadius:16,
                    marginTop:10
                  }}
                />
              )}
            </label>
          )}
            {type==='surprise'&&(
  <label>
    Tambahkan foto atau video (opsional)
    <input
      type="file"
      accept="image/*,video/*"
      onChange={e=>{
        const file=e.target.files?.[0]||null;
        setImageFile(file);
        setImagePreview(file?URL.createObjectURL(file):'');
      }}
    />

    {imagePreview&&imageFile?.type.startsWith('image/')&&(
      <img src={imagePreview} alt="Pratinjau foto kejutan"
        style={{width:'100%',maxHeight:260,objectFit:'cover',borderRadius:16,marginTop:10}}
      />
    )}

    {imagePreview&&imageFile?.type.startsWith('video/')&&(
      <video src={imagePreview} controls
        style={{width:'100%',maxHeight:260,borderRadius:16,marginTop:10}}
      />
    )}
  </label>
)}
          <label>
            {c.field}
            <textarea
              required
              rows="5"
              value={body}
              onChange={e=>setBody(e.target.value)}
              placeholder="Tulis dari hati…"
            />
          </label>

          <button className="primary wide" type="submit">
            <Send size={16}/>
            {editId?'Simpan perubahan ♡':'Simpan dengan cinta'}
          </button>
        </form>
      </motion.div>
    </div>
  );
}

createRoot(document.getElementById('root')).render(<App/>);
