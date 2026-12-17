const $=s=>document.querySelector(s), money=n=>new Intl.NumberFormat('ar-EG',{maximumFractionDigits:2}).format(Number(n||0))+' ج.م';
const stageName=s=>s==='prep'?'الإعدادية':'الابتدائية';
const gradeName=(s,g)=>s==='prep'?['','الأول','الثاني','الثالث'][g]:['','','','','الرابع','الخامس','السادس'][g];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function showToast(message, type='info') {
  let host=document.getElementById('sfaToastHost');
  if(!host){host=document.createElement('div');host.id='sfaToastHost';host.className='toast-host';host.setAttribute('aria-live','polite');document.body.appendChild(host);}
  const toast=document.createElement('div');toast.className=`sfa-toast ${type}`;
  const icon=type==='success'?'✓':type==='error'?'!':'i';
  toast.innerHTML=`<span class="toast-icon">${icon}</span><span class="toast-message"></span><button class="toast-close" aria-label="إغلاق">×</button>`;
  toast.querySelector('.toast-message').textContent=message;
  toast.querySelector('.toast-close').onclick=()=>toast.remove();host.appendChild(toast);
  window.setTimeout(()=>{toast.classList.add('toast-hide');window.setTimeout(()=>toast.remove(),250);},4800);
}
function updateAuthNavigation(){
  const nav=document.querySelector('.nav'); if(!nav)return;
  const loginLink=nav.querySelector('a[href="login.html"]');
  const signupLink=nav.querySelector('a[href="signup.html"]');
  const myCourses=nav.querySelector('a[href="my-courses.html"]');
  const account=nav.querySelector('a[href="account.html"]');
  let logoutButton=nav.querySelector('[data-sfa-logout]')||nav.querySelector('button[onclick="logout()"]');
  if(logoutButton)logoutButton.dataset.sfaLogout='true';
  if(sfaUser){
    if(loginLink)loginLink.hidden=true;if(signupLink)signupLink.hidden=true;
    if(myCourses)myCourses.hidden=false;if(account)account.hidden=false;
    if(!logoutButton){logoutButton=document.createElement('button');logoutButton.type='button';logoutButton.className='btn secondary';logoutButton.dataset.sfaLogout='true';logoutButton.textContent='تسجيل الخروج';logoutButton.onclick=logout;nav.appendChild(logoutButton);}
    logoutButton.hidden=false;
  }else{
    if(loginLink)loginLink.hidden=false;if(signupLink)signupLink.hidden=false;
    if(myCourses)myCourses.hidden=true;if(account)account.hidden=true;
    if(logoutButton)logoutButton.hidden=true;
  }
}
async function boot(){
  let refreshError=null;
  try { await window.sfaReady; await sfaRefresh(); } catch(e) { refreshError=e; console.error('Supabase profile/session refresh:',e); }
  updateAuthNavigation();
  const current=location.pathname.split('/').pop();
  if(sfaUser && (current==='login.html'||current==='signup.html')){location.replace('index.html');return;}
  if(!sfaUser && ['my-courses.html','account.html','checkout.html','lesson-player.html'].includes(current)){location.replace('login.html');return;}
  const name=$('#welcomeName'); if(name) name.textContent=sfaProfile?.full_name||'أهلًا بك';
  const bal=$('#walletBalance'); if(bal) bal.textContent=sfaWallet?money(sfaWallet.balance):'سجّل الدخول لعرض رصيدك';
  const stage=$('#profileStage');
  if(stage&&sfaProfile) stage.textContent=`${stageName(sfaProfile.stage)} · الصف ${gradeName(sfaProfile.stage,sfaProfile.grade)} · ${sfaProfile.track==='languages'?'لغات':'عام'}`;
  if($('#courseGrid')) await renderCourses('#courseGrid');
  if($('#allCourses')) await renderCourses('#allCourses');
  if(refreshError && !sfaProfile) { const m=$('#pageMessage'); if(m) m.textContent='تعذر تحميل بيانات الحساب، لكن يمكنك تصفح الكورسات المنشورة. '+(refreshError.message||''); }
  try {
    if($('#myCourses')) await initMyCourses();
    if($('#accountForm')) await initAccount();
    if($('#courseDetails')) await initCourseDetails();
    if($('#lessonPage')) await initLessonPage();
    if($('#checkoutPage')) await initCheckout();
  } catch(e) { console.error(e); const m=$('#pageMessage')||$('#courseDetails')||$('#checkoutPage'); if(m) m.textContent='حدث خطأ: '+(e.message||'تعذر إكمال تحميل الصفحة.'); }
  const pending=sessionStorage.getItem('sfaToast');
  if(pending){sessionStorage.removeItem('sfaToast');showToast(pending,'success');}
}
document.addEventListener('DOMContentLoaded',boot);
async function signup(e){
  e.preventDefault();
  const full_name=$('#name').value.trim(),email=$('#email').value.trim(),password=$('#password').value,stage=$('#stage').value,grade=Number($('#grade').value),track=$('#track').value;
  if(!full_name||!email||password.length<8||!stage||!grade||!track){showToast('أكمل البيانات وتأكد أن كلمة المرور 8 أحرف على الأقل.','error');return;}
  const button=e.submitter||$('#signupForm button[type="submit"]');if(button){button.disabled=true;button.textContent='جارٍ إنشاء الحساب…';}
  try{
    const {data,error}=await db.auth.signUp({email,password,options:{data:{full_name,stage,grade,track},emailRedirectTo:new URL('index.html',location.href).href}});
    if(error)throw error;
    if(data.session){await sfaRefresh();sessionStorage.setItem('sfaToast','تم إنشاء حسابك وتسجيل دخولك بنجاح. أهلاً بك!');location.replace('my-courses.html');return;}
    showToast('تم إنشاء الحساب. افتح رسالة التأكيد التي وصلتك إلى بريدك الإلكتروني، وبعد تأكيده سيتم تسجيل دخولك تلقائيًا إذا أعادك رابط التأكيد إلى المنصة.','success');
    const msg=$('#pageMessage');if(msg)msg.textContent='تحقق من بريدك الإلكتروني لتأكيد الحساب. لا تحتاج إلى إنشاء حساب مرة أخرى.';
  }catch(error){console.error(error);showToast(error.message||'تعذر إنشاء الحساب. حاول مرة أخرى.','error');}
  finally{if(button){button.disabled=false;button.textContent='إنشاء الحساب';}}
}
function updateGradeOptions(){const st=$('#stage'),gr=$('#grade');if(!st||!gr)return;const a=st.value==='primary'?[4,5,6].map(n=>[n,gradeName('primary',n)+' الابتدائي']):[1,2,3].map(n=>[n,gradeName('prep',n)+' الإعدادي']);gr.innerHTML='<option value="">اختر الصف</option>'+a.map(x=>`<option value="${x[0]}">${x[1]}</option>`).join('');}
async function login(e){
  e.preventDefault();const button=e.submitter||e.target.querySelector('button[type="submit"]');
  if(button){button.disabled=true;button.textContent='جارٍ تسجيل الدخول…';}
  try{
    const {error}=await db.auth.signInWithPassword({email:$('#email').value.trim(),password:$('#password').value});
    if(error)throw error;await sfaRefresh();
    if(!sfaProfile||sfaProfile.role!=='student'){await db.auth.signOut();throw new Error('هذا الحساب غير مهيأ كحساب طالب.');}
    sessionStorage.setItem('sfaToast','تم تسجيل الدخول بنجاح.');location.replace('my-courses.html');
  }catch(error){showToast(error.message||'تعذر تسجيل الدخول. تحقق من البريد وكلمة المرور.','error');}
  finally{if(button){button.disabled=false;button.textContent='دخول';}}
}
async function renderCourses(target){
  const el=$(target); if(!el)return;
  el.innerHTML='<div class="empty">جارٍ تحميل الكورسات…</div>';
  try {
    let q=db.from('courses').select('id,title,description,price,stage,grade,track,thumbnail_url,is_demo')
      .eq('status','published').order('created_at',{ascending:false});
    if(sfaProfile) {
      q=q.eq('stage',sfaProfile.stage).eq('grade',sfaProfile.grade).eq('track',sfaProfile.track);
    } else {
      // Visitors can preview all published promotional courses across grade levels.
      q=q.eq('is_demo',true);
    }
    const {data,error}=await q;
    if(error) throw error;
    const assetPath=(path)=>path && !/^https?:\/\//i.test(path) ? path.replace(/^assets\//,'assets/') : path;
    el.innerHTML=(data||[]).map(c=>`<article class="card"><img class="course-cover" loading="lazy" decoding="async" width="1280" height="720" src="${esc(assetPath(c.thumbnail_url)||'assets/promo-chemistry.webp')}" alt="${esc(c.title)}" onerror="this.onerror=null;this.src='assets/teacher-hero.webp'"><div class="card-body"><span class="tag">${c.track==='languages'?'لغات':'عام'} · ${c.is_demo?'كورس تجريبي':'كورس'}</span><h3>${esc(c.title)}</h3><p>${esc(c.description||'محتوى تعليمي منظم مع شرح ودروس متدرجة.')}</p><div class="price">${Number(c.price)===0?'مجاني':money(c.price)}</div><a class="btn full" href="course.html?id=${encodeURIComponent(c.id)}">تفاصيل الكورس</a></div></article>`).join('')||'<div class="empty">لا توجد كورسات منشورة لصفك ومسارك حاليًا.</div>';
  } catch(error) {
    console.error('Course catalog error:',error);
    el.innerHTML=`<div class="empty">تعذر تحميل الكورسات من قاعدة البيانات.<br><small>${esc(error.message||error.details||'تحقق من اتصال الإنترنت وإعدادات Supabase.')}</small><br><button class="btn secondary" type="button" onclick="renderCourses('${target}')">إعادة المحاولة</button></div>`;
  }
}
async function initMyCourses(){if(!sfaUser){location.href='login.html';return;}const {data,error}=await db.from('enrollments').select('course_id,paid_amount,created_at,courses(id,title,description,thumbnail_url)').eq('user_id',sfaUser.id);const el=$('#myCourses');if(error){el.textContent=error.message;return;}el.innerHTML=(data||[]).map(x=>`<article class="card"><img class="course-cover" loading="lazy" decoding="async" width="1280" height="720" src="${esc(x.courses?.thumbnail_url||'assets/promo-chemistry.webp')}" alt="${esc(x.courses?.title||'كورس')}"><div class="card-body"><h3>${esc(x.courses?.title||'كورس')}</h3><p>قيمة الاشتراك: ${money(x.paid_amount)}</p><a class="btn full" href="course.html?id=${x.course_id}">فتح الكورس</a></div></article>`).join('')||'<div class="empty">لم تشترك في أي كورس بعد.</div>';}
async function initAccount(){if(!sfaUser){location.href='login.html';return;}$('#accountName').value=sfaProfile.full_name||'';$('#accountEmail').value=sfaUser.email||'';$('#walletBalance').textContent=money(sfaWallet.balance);$('#accountForm').addEventListener('submit',saveAccount);}
async function saveAccount(e){e.preventDefault();const {error}=await db.from('profiles').update({full_name:$('#accountName').value.trim()}).eq('id',sfaUser.id);alert(error?error.message:'تم حفظ الاسم.');}
async function initCourseDetails(){const id=new URLSearchParams(location.search).get('id');const {data:c,error}=await db.from('courses').select('*,lessons(id,title,description,duration_seconds,position,is_free_preview)').eq('id',id).single();const el=$('#courseDetails');if(error||!c){el.innerHTML='<div class="empty">الكورس غير موجود أو غير متاح لصفك.</div>';return;}el.innerHTML=`<div class="course-detail"><div><img class="course-cover" style="border-radius:18px" src="${esc(c.thumbnail_url||'assets/promo-chemistry.webp')}"></div><div><span class="tag">${c.track==='languages'?'لغات':'عام'}</span><h1>${esc(c.title)}</h1><p class="muted">${esc(c.description)}</p><h2>${Number(c.price)===0?'مجاني':money(c.price)}</h2><a class="btn" href="checkout.html?id=${c.id}">${Number(c.price)===0?'ابدأ الكورس مجانًا':'اشترك الآن'}</a><h3>محتوى الكورس</h3><div class="lesson-list">${(c.lessons||[]).sort((a,b)=>a.position-b.position).map((l,i)=>`<div class="lesson-item"><span>${i+1}. ${esc(l.title)}</span><span class="tag">${l.is_free_preview?'معاينة مجانية':'للمشتركين'}</span></div>`).join('')||'سيتم إضافة الدروس قريبًا.'}</div></div></div>`;}
async function initCheckout(){if(!sfaUser){location.href='login.html';return;}const id=new URLSearchParams(location.search).get('id');const {data:c,error}=await db.from('courses').select('id,title,price,stage,grade,track').eq('id',id).eq('status','published').single();if(error||!c){$('#checkoutPage').textContent='الكورس غير متاح.';return;}const isFree=Number(c.price)===0;$('#checkoutPage').innerHTML=`<h1>${isFree?'الالتحاق بالكورس المجاني':'إتمام الاشتراك'}</h1><p>${esc(c.title)}</p><h2>${isFree?'مجاني':money(c.price)}</h2>${isFree?'':'<p>رصيد محفظتك: '+money(sfaWallet?.balance||0)+'</p>'}<button class="btn full" id="walletBuy">${isFree?'ابدأ الكورس مجانًا':'شراء من المحفظة التجريبية'}</button>${isFree?'':'<div class="notice">إذا لم يكن لديك رصيد كافٍ، يمكنك إرسال طلب دفع فوري. تأكيد الدفع في هذه النسخة يتم يدويًا بعد التحقق من عملية فوري، ولا يتم فتح الكورس بمجرد إرسال الطلب.</div><div class="field"><label>رقم مرجع فوري (بعد الدفع)</label><input id="fawryRef" placeholder="أدخل رقم العملية بعد الدفع"></div><button class="btn secondary full" id="fawryBuy">إرسال طلب تأكيد فوري</button>'}<p id="checkoutMsg" class="muted"></p>`;$('#walletBuy').onclick=async()=>{const {error}=await db.rpc('purchase_course',{p_course_id:id});if(error){$('#checkoutMsg').textContent=error.message;return;}await sfaRefresh();location.href='my-courses.html';};if(!isFree)$('#fawryBuy').onclick=async()=>{const ref=$('#fawryRef').value.trim();if(!ref){$('#checkoutMsg').textContent='أدخل رقم مرجع فوري.';return;}const {data,error}=await db.rpc('request_fawry_payment',{p_course_id:id,p_reference:ref});$('#checkoutMsg').textContent=error?error.message:'تم تسجيل طلب الدفع. سيُفتح الكورس بعد مراجعة المدرس للعملية.';};}
async function initLessonPage(){if(!sfaUser){location.href='login.html';return;}const id=new URLSearchParams(location.search).get('id');const {data:l,error}=await db.from('lessons').select('id,title,description,course_id,is_free_preview,position,courses(title)').eq('id',id).single();if(error||!l){$('#lessonPage').textContent='الدرس غير موجود.';return;}if(!l.is_free_preview){const {data:en}=await db.from('enrollments').select('id').eq('user_id',sfaUser.id).eq('course_id',l.course_id).maybeSingle();if(!en){$('#lessonPage').innerHTML='<div class="empty">هذا الدرس للمشتركين فقط.</div>';return;}}$('#lessonPage').innerHTML=`<h1>${esc(l.title)}</h1><p class="muted">${esc(l.courses?.title||'')}</p><div class="video-box" id="videoBox"></div><p>${esc(l.description)}</p><button class="btn" id="doneBtn">تم مشاهدة الدرس</button><p id="lessonMsg" class="muted"></p>`;const {data:v}=await db.from('lesson_videos').select('video_path').eq('lesson_id',id).maybeSingle();if(v?.video_path){let url=v.video_path;if(!/^https?:/i.test(url)){const {data:signed}=await db.storage.from('lesson-videos').createSignedUrl(url,3600);url=signed?.signedUrl;}if(url)$('#videoBox').innerHTML=`<video controls controlsList="nodownload" src="${esc(url)}"></video>`;}else $('#videoBox').innerHTML='<div class="empty">لم يتم رفع فيديو لهذا الدرس بعد.</div>';$('#doneBtn').onclick=async()=>{const {error}=await db.from('lesson_progress').upsert({user_id:sfaUser.id,lesson_id:id},{onConflict:'user_id,lesson_id'});$('#lessonMsg').textContent=error?error.message:'تم تسجيل تقدمك.';};}
async function logout(){try{await sfaLogout();}catch(e){showToast(e.message||'تعذر تسجيل الخروج','error');}}
