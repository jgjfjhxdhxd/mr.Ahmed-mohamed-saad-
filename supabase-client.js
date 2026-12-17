// Supabase SDK loader: try jsDelivr first (loaded by HTML), then Unpkg.
(function () {
  function initialize() {
    if (!window.supabase || !window.SFA_SUPABASE_URL || !window.SFA_SUPABASE_KEY) {
      throw new Error('تعذر تحميل مكتبة Supabase. تحقق من الإنترنت أو جرّب تحديث الصفحة.');
    }
    window.db = window.supabase.createClient(window.SFA_SUPABASE_URL, window.SFA_SUPABASE_KEY, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
    });
    window.sfaUser = null;
    window.sfaProfile = null;
    window.sfaWallet = null;
    window.sfaRefresh = async function () {
      const { data: { user }, error } = await db.auth.getUser();
      if (error) throw error;
      sfaUser = user;
      sfaProfile = null; sfaWallet = null;
      if (user) {
        const { data: profile, error: pe } = await db.from('profiles')
          .select('id,full_name,role,stage,grade,track').eq('id', user.id).maybeSingle();
        if (pe) throw pe;
        if (profile) sfaProfile = profile;
        const { data: wallet, error: we } = await db.from('wallets')
          .select('balance').eq('user_id', user.id).maybeSingle();
        if (we) throw we;
        if (wallet) sfaWallet = wallet;
      }
      return { user, profile: sfaProfile, wallet: sfaWallet };
    };
    db.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT') { window.sfaUser=null; window.sfaProfile=null; window.sfaWallet=null; }
    });
    window.sfaLogout = async function () { const {error}=await db.auth.signOut(); if(error) throw error; location.replace('index.html'); };
  }

  window.sfaReady = new Promise((resolve, reject) => {
    try {
      if (window.supabase) { initialize(); resolve(); return; }
      const fallback = document.createElement('script');
      fallback.src = 'https://unpkg.com/@supabase/supabase-js@2';
      fallback.onload = () => { try { initialize(); resolve(); } catch (e) { reject(e); } };
      fallback.onerror = () => reject(new Error('تعذر تحميل مكتبة Supabase من مصادرها. تحقق من الإنترنت أو إعدادات حجب المواقع.'));
      document.head.appendChild(fallback);
    } catch (e) { reject(e); }
  });
})();
