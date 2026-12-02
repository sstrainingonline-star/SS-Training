// Free-course addition. Uses existing Appwrite Auth; progress remains on this browser.
// No Stripe, payment keys, database migration or new backend functions are introduced.
(()=>{
 const ids=[11,12],isFree=id=>ids.includes(Number(id));
 let user=null,freeState={courses:{},entitlements:{}},pending=null;
 const original={cs,save,owned,checkout:beginCheckout,portal:renderPortal,media:videoBlock,history:restoreHistory,certificate:certificateMarkup,learner:$('learner').onclick};
 const key=()=>user?'ssFreeCoursesV1:'+user.$id:null;
 // Local session proof (code-only fix for iOS Safari blocking Appwrite's
 // third-party cookie). Appwrite still verifies the password at login and
 // returns 201 with the learner's identity; the proof only remembers a login
 // Appwrite has just approved, so the learner stays signed in when the
 // follow-up GET /account arrives as a guest (401 missing scopes). It gates
 // free courses only. A forged proof can at most open free content.
 const SS_FREE_SESSION_KEY='ssFreeSession';
 function freeProof(){try{const p=JSON.parse(localStorage.getItem(SS_FREE_SESSION_KEY)||'null');if(!p||!p.userId||!p.email)return null;if(p.expire){const t=Date.parse(p.expire);if(!isNaN(t)&&Date.now()>t){freeClearProof();return null}}return p}catch{return null}}
 function freeStoreProof(session,email,name){try{localStorage.setItem(SS_FREE_SESSION_KEY,JSON.stringify({userId:session.userId,email:email,name:(session&&session.userName)||name||'',expire:(session&&session.expire)||null,at:Date.now()}))}catch{}}
 function freeClearProof(){try{localStorage.removeItem(SS_FREE_SESSION_KEY)}catch{}}
 function proofAccount(p){return{$id:p.userId,name:p.name||'SS Training Learner',email:p.email}}
 function reset(){user=null;freeState={courses:{},entitlements:{}};exam=null;}
 function activate(account){user=account;try{freeState=JSON.parse(localStorage.getItem(key())||'{"courses":{},"entitlements":{}}')}catch{freeState={courses:{},entitlements:{}}}freeState.courses=freeState.courses||{};freeState.entitlements=freeState.entitlements||{};}
 cs=function(id){if(!isFree(id))return original.cs(id);return freeState.courses[id]||(freeState.courses[id]={completed:[],answers:{},reflections:{},started:Date.now(),finalScore:null,feedback:null,attempts:[]})};
 save=function(){original.save();if(user)localStorage.setItem(key(),JSON.stringify(freeState))};
 owned=function(id){return isFree(id)?!!user&&freeState.entitlements[id]===true:original.owned(id)};
 beginCheckout=async function(id){if(!isFree(id))return original.checkout(id);pending=id;
  try{activate(await ssAppwriteRequest('/account'));enrol()}catch(e){const p=freeProof();if(p){activate(proofAccount(p));enrol();return}reset();go('login');$('freeAuthStatus').textContent='Sign in or create an account to enrol on this free course.'}
 };
 function enrol(){if(!user||!isFree(pending))return;const id=pending;freeState.entitlements[id]=true;pending=null;save();draw();renderPortal();openCourse(id)}
 restoreHistory=function(st){if(st?.page==='lesson'&&isFree(st.course)&&!owned(st.course))return detail(st.course,{fromHistory:true});return original.history(st)};
 // Course 12 visual guide: slideshow panel under the Listen player.
 // Course 11 uses the same panel (same helpers, same behaviour).
 // Same images and beat timings as the approved Course 12 review videos.
 // The audio player itself is untouched; the panel only follows its clock.
 function ssVisualsPanel(visuals){
  const first=visuals[0];
  return `<div class="free-slideshow"><img class="free-slideshow-img" src="${esc(first.image)}" alt=""><p class="free-slideshow-caption">${esc(first.caption)}</p></div>`;
 }
 function ssBeatAt(visuals,t){let i=0;for(let k=0;k<visuals.length;k++){if(t>=visuals[k].start)i=k}return i}
 function ssWireSlideshow(visuals){
  const audio=document.querySelector('.free-audio');
  if(!audio)return;
  const panel=audio.parentElement?audio.parentElement.querySelector('.free-slideshow'):null;
  if(!panel)return;
  const img=panel.querySelector('.free-slideshow-img'),cap=panel.querySelector('.free-slideshow-caption');
  if(!img||!cap)return;
  let idx=-1;
  function show(i){
   if(i===idx)return;
   idx=i;
   img.src=visuals[i].image;
   cap.textContent=visuals[i].caption;
   const next=visuals[i+1];
   if(next){const pre=new Image();pre.src=next.image;}
  }
  function sync(){show(ssBeatAt(visuals,audio.currentTime||0))}
  function hideOnFail(){panel.style.display='none'}
  img.addEventListener('error',hideOnFail);
  if(img.complete&&img.naturalWidth===0)hideOnFail();
  audio.addEventListener('timeupdate',sync);
  audio.addEventListener('seeked',sync);
  audio.addEventListener('loadedmetadata',sync);
  sync();
 }
 videoBlock=function(m){
  if(!isFree(currentCourse))return original.media(m);
  let media=`<figure class="free-media"><img src="${esc(m.image)}" alt="${esc(m.imageAlt||m.title)}"><figcaption>${esc(m.subtitle)}</figcaption></figure>`;
  if(m.audio){media+=`<p class="audio-label">Listen to this unit</p><audio class="free-audio" controls preload="metadata" src="${esc(m.audio)}"></audio>`;}
  if(Number(currentCourse)===12&&Array.isArray(m.visuals)&&m.visuals.length){media+=ssVisualsPanel(m.visuals);setTimeout(()=>ssWireSlideshow(m.visuals),0);}
  else if(Number(currentCourse)===11&&Array.isArray(m.visuals)&&m.visuals.length){media+=ssVisualsPanel(m.visuals);setTimeout(()=>ssWireSlideshow(m.visuals),0);}
  else if(m.video){try{const url=new URL(m.video,location.href);if(url.protocol==='https:'||url.origin===location.origin){if(/\.(mp4|webm)(?:\?|$)/i.test(url.href))media+=`<video class="free-video" controls preload="metadata" src="${esc(url.href)}"></video>`;else if(['www.youtube.com','www.youtube-nocookie.com','player.vimeo.com'].includes(url.hostname))media+=`<iframe class="free-video" src="${esc(url.href)}" title="${esc(m.title)} demonstration" allowfullscreen loading="lazy"></iframe>`}}catch{}}
  else media+='<p class="video-later">Supporting video to follow. You can complete the written learning and activities now.</p>';
  return media;
 };
 certificateMarkup=function(id){if(!isFree(id))return original.certificate(id);if(!owned(id)||cs(id).completed.length!==SS_CONTENT[id].modules.length||cs(id).finalScore<80)return '<p>Complete the course and pass the final assessment first.</p>';
  const previous=state.profile;try{state.profile={name:user.name||'SS Training Learner',email:user.email};return original.certificate(id)}finally{state.profile=previous}
 };
 renderPortal=function(){original.portal();if(!C.length)return;
  const available=C.filter(c=>owned(c.id));
  if($('continueCourse')){const active=available.find(c=>cs(c.id).completed.length)||available[0];$('continueCourse').onclick=()=>openCourse(active.id)}
  if(available.length){$('portal').insertAdjacentHTML('beforeend',`<div class="free-dashboard"><h2>Choose your learning</h2>${available.map(c=>`<button class="soft" data-resume="${c.id}">${esc(c.title)} · ${c.hours} CPD hours</button>`).join('')}</div>`);document.querySelectorAll('[data-resume]').forEach(b=>b.onclick=()=>openCourse(+b.dataset.resume))}
  if(user)$('portal').insertAdjacentHTML('beforeend','<p class="free-storage-note">Free-course progress is saved on this browser for your account. It does not yet sync between devices. Keep this browser’s data until account-wide storage is connected.</p>');
  if(user&&$('signout'))$('signout').onclick=async()=>{save();try{await ssAppwriteRequest('/account/sessions/current',{method:'DELETE'})}catch{}ssClearSession();freeClearProof();reset();SS_ADMIN_AUTHORISED=false;draw();go('home')};
 };
 const login=$('login').querySelector('.login');
 login.insertAdjacentHTML('beforeend','<div class="free-account"><h3>Free course account</h3><p>Create a free account or sign in below &mdash; your free courses and certificate use this account.</p><label>Full name for your certificate<input id="freeName" autocomplete="name" maxlength="120"></label><label>Email<input id="freeEmail" type="email" autocomplete="username" placeholder="name@email.com"></label><label>Password<div class="free-pw-row"><input id="freePassword" type="password" autocomplete="new-password" placeholder="At least 8 characters" style="flex:1"><button type="button" class="soft free-pw-toggle" id="freeTogglePassword" aria-label="Show password" aria-pressed="false">\u{1F441}</button></div></label><button class="soft" id="freeSignIn">Sign in to free courses</button><button class="soft" id="freeRegister">Create free learner account</button><p id="freeAuthStatus" role="status" aria-live="polite"></p></div>');
 function freeFieldValue(id){const el=$(id);return el?el.value:''}
 function friendlyAuthError(e){const m=String(e&&e.message||e||'');if(/already exists/i.test(m))return 'An account already exists for that email. Use "Sign in to free courses" instead.';if(/invalid.*email.*password|invalid credentials/i.test(m))return 'Email or password not recognised. Check them and try again, or create a free account below.';if(/password.*8|password.*length/i.test(m))return 'Choose a password of at least 8 characters.';if(/verif/i.test(m))return 'This account needs email verification first. Check your inbox for the verification email, then sign in again.';if(/failed to fetch|network|appwrite configuration/i.test(m))return 'Could not reach the sign-in service. Check your connection and try again.';if(/missing scopes/i.test(m))return 'Sign-in did not stick — your browser blocked the login. Please try again, or try a different browser.';return m||'Sign-in failed. Please try again.'}
 async function signIn(create){const email=freeFieldValue('freeEmail').trim()||$('loginEmail').value.trim(),password=freeFieldValue('freePassword')||$('loginPassword').value,name=$('freeName').value.trim();if(!email||!password)throw Error('Enter your email and password in the boxes above.');if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))throw Error('Enter a valid email address.');if(create){if(!name)throw Error('Enter your name for the certificate.');if(password.length<8)throw Error('Choose a password of at least 8 characters.');await ssAppwriteRequest('/account',{method:'POST',body:JSON.stringify({userId:'unique()',email,password,name})})}
  const oldProof=freeProof();if(oldProof&&oldProof.email.toLowerCase()!==email.toLowerCase())freeClearProof();
  save();reset();const session=await ssCreateSession(email,password);freeStoreProof(session,email,name);try{activate(await ssAppwriteRequest('/account'))}catch(e){if(!/missing scopes/i.test(String(e&&e.message||e)))throw e;if(!session||!session.userId)throw e;activate({$id:session.userId,name:session.userName||name,email:email})}$('loginPassword').value='';const fp=$('freePassword');if(fp){fp.value='';fp.type='password'}const ft=$('freeTogglePassword');if(ft){ft.textContent='\u{1F441}';ft.setAttribute('aria-pressed','false');ft.setAttribute('aria-label','Show password')}$('freeAuthStatus').textContent='Signed in.';$('freeAuthStatus').classList.remove('free-auth-error');$('freeAuthStatus').classList.add('free-auth-ok');if(pending)enrol();else{draw();renderPortal();go('portal')}
 }
 async function auth(create){const status=$('freeAuthStatus');status.classList.remove('free-auth-error','free-auth-ok');const buttons=[$('freeRegister'),$('freeSignIn'),$('learner')];buttons.forEach(b=>b.disabled=true);try{await signIn(create)}catch(e){status.textContent=friendlyAuthError(e);status.classList.add('free-auth-error')}finally{buttons.forEach(b=>b.disabled=false)}}
 $('freeSignIn').onclick=()=>auth(false);$('freeRegister').onclick=()=>auth(true);
 const freeToggle=$('freeTogglePassword'),freePassword=$('freePassword');
 if(freeToggle&&freePassword){freeToggle.onclick=()=>{const show=freePassword.type==='password';freePassword.type=show?'text':'password';freeToggle.setAttribute('aria-pressed',String(show));freeToggle.setAttribute('aria-label',show?'Hide password':'Show password');freeToggle.textContent=show?'\u{1F648}':'\u{1F441}'}}
 $('learner').onclick=()=>{if(pending)return auth(false);const e=$('freeEmail'),p=$('freePassword');if(e&&p&&e.value.trim()&&p.value)return auth(false);return original.learner()};
 // Clear the free learner context when switching to the administrator identity.
 const adminLogin=$('admin').onclick;$('admin').onclick=async()=>{save();reset();freeClearProof();return adminLogin()};
 const adminOut=$('adminSignOut');if(adminOut){const old=adminOut.onclick;adminOut.onclick=async()=>{save();reset();freeClearProof();return old()}}
 ssAppwriteRequest('/account').then(a=>{activate(a);draw();renderPortal()}).catch(()=>{const p=freeProof();if(p){activate(proofAccount(p));draw();renderPortal()}});
})();
