(() => {
  'use strict';
  const frame = window.frameElement;
  if (!frame) {
    location.replace('/dashboard.html#website-management-panel');
    return;
  }
  {
    document.body.classList.add('inside-dashboard');
    new ResizeObserver(() => {
      const height = document.querySelector('main').getBoundingClientRect().height;
      if (height > 0) frame.style.height = Math.ceil(height) + 'px';
    }).observe(document.querySelector('main'));
  }
  const $=id=>document.getElementById(id);
  if(!window.firebase){$('status').textContent='Could not load office sign-in. Reload and try again.';return;}
  firebase.initializeApp({
    apiKey:'AIzaSyD106wvdrJI0PKO93UOWCLRg94pck9O7EU',
    authDomain:'astrology-automation.firebaseapp.com',
    projectId:'astrology-automation',
    appId:'1:121376511405:web:f78dbff52d26b22640fd24'
  });
  const auth=firebase.auth();
  const pane=$('pane'), signIn=$('sign-in'), workspace=$('workspace'), signOut=$('sign-out');
  const tabs=[...document.querySelectorAll('[data-view]')];
  const msg=text=>{$('status').textContent=text;};
  const stamp=value=>value?new Intl.DateTimeFormat('en-IN',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Kolkata'}).format(new Date(value))+' IST':'';
  const node=(tag,value,cls)=>{const el=document.createElement(tag);if(value)el.textContent=value;if(cls)el.className=cls;return el;};
  const button=(label,run,cls)=>{const b=node('button',label,cls);b.type='button';b.onclick=run;return b;};
  const link=(label,href)=>{const a=node('a',label);a.href=href;return a;};
  const label=(name,control)=>{const l=node('label',name);l.append(control);return l;};
  const select=(values,active)=>{const s=node('select');for(const [id,name] of values)s.add(new Option(name,id));s.value=active;return s;};
  const input=(value,max)=>{const el=node('input');el.value=value;el.maxLength=max;return el;};
  const area=(value,max,rows)=>{const el=node('textarea');el.value=value;el.maxLength=max;el.rows=rows;return el;};
  const statuses=[['new','New'],['in-progress','In progress'],['closed','Closed']];
  const serviceNames={'personal-consultation':'Astrological Consultation','match-making':'Match Making',muhurt:'Muhurat Guidance','marriage-relationship':'Marriage & Relationship','birth-time-suggestion':'Birth Time Rectification','critical-illness-support':'Critical Illness Support','child-birth-time-enquiry':'Child-birth Time Enquiry','birth-chart-reading':'Personal Kundli',general:'General enquiry'};
  let view='enquiries', queueStatus='new', kind='all', generation=0, draftDirty=false, testimonialView='pending';
  async function api(action,fields={}) {
    const user=auth.currentUser;
    if(!user)throw Error('sign-in-required');
    const response=await fetch('https://us-central1-astrology-automation.cloudfunctions.net/websiteDesk',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+await user.getIdToken()},body:JSON.stringify({action,...fields})});
    const data=await response.json();
    if(!response.ok)throw Error(data.error);
    return data;
  }
  function explain(e){return {
    'office-only':'An active owner or admin account with a verified email is required.',
    'office-role-required':'Your office profile needs an active Owner or Admin role to manage the website.',
    'sign-in-required':'Sign in again to continue.',
    'invalid-input':'Check the required fields and their lengths.',
    'version-conflict':'This post changed in another session. Reload its latest version before saving.',
    'already-reviewed':'This testimonial was already reviewed. Refresh the list.'
  }[e.message]||'The operation could not be completed. Please try again.';}
  function toolbar(title,actions=[]){const h=node('div','','toolbar');h.append(node('h2',title),...actions);pane.append(h);}
  function change(what){
    if(draftDirty && !confirm('Discard unsaved blog changes?'))return;
    draftDirty=false;view=what;
    for(const tab of tabs){if(tab.dataset.view===view)tab.setAttribute('aria-current','page');else tab.removeAttribute('aria-current');}
    load();
  }
  async function load(){
    const version=++generation;
    msg('');pane.replaceChildren(node('p','Loading…'));
    try{
      if(view==='enquiries'){
        const {items}=await api('enquiries',{status:queueStatus});
        if(version===generation)drawEnquiries(items);
      } else if(view==='blogs'){
        const {posts}=await api('blogs');
        if(version===generation)drawBlogs(posts);
      } else {
        const {items}=await api(testimonialView==='pending'?'queue':'publishedTestimonials');
        if(version===generation)drawFeedback(items);
      }
    }catch(e){if(version===generation){pane.replaceChildren(node('p',explain(e)),button('Retry',load));}}
  }
  function drawEnquiries(items){
    pane.replaceChildren();
    const filters=node('div','','filter');
    const statusFilter=select(statuses,queueStatus);
    statusFilter.onchange=()=>{queueStatus=statusFilter.value;load();};
    const kindFilter=select([['all','All requests'],['enquiry','Enquiries'],['callback','Callbacks']],kind);
    kindFilter.onchange=()=>{kind=kindFilter.value;drawEnquiries(items);};
    filters.append(label('Status',statusFilter),label('Type',kindFilter),button('Refresh',load));
    toolbar('Enquiries & callbacks',[filters]);
    const rows=items.filter(item=>kind==='all'||item.kind===kind);
    if(!rows.length){pane.append(node('p','No requests match these filters.'));return;}
    const list=node('div','','records');
    for(const item of rows){
      const card=node('article','','record');
      const edit=node('details');
      const heading=node('summary',(item.kind==='callback'?'Callback':'Enquiry')+' · '+item.name+' · '+(serviceNames[item.service]||item.service));
      const facts=node('div','','details');
      facts.append(node('small',stamp(item.createdAt)+' · '+item.id.slice(-8).toUpperCase()));
      facts.append(link(item.email,'mailto:'+item.email));
      if(item.phone)facts.append(link(item.phone,'tel:'+item.phone.replace(/[^+0-9]/g,'')));
      if(item.preferred)facts.append(node('span','Preferred callback: '+item.preferred+' IST'));
      if(item.message)facts.append(node('p',item.message));
      const choice=select(statuses,item.status);
      const notes=area(item.officeNote||'',1000,3);
      const save=button('Save request update',async()=>{
        save.disabled=true;
        try{await api('updateEnquiry',{id:item.id,status:choice.value,note:notes.value});await load();msg('Request updated.');}
        catch(e){msg(explain(e));save.disabled=false;}
      },'primary');
      edit.append(heading,facts,label('Request status',choice),label('Office note',notes),save);card.append(edit);list.append(card);
    }
    pane.append(list);
  }
  function drawBlogs(posts){
    pane.replaceChildren();
    toolbar('Blog posts',[button('New article',()=>editBlog(), 'primary'),button('Refresh',load)]);
    if(!posts.length){pane.append(node('p','No articles yet. Write your first draft, then publish it when ready.'));return;}
    const list=node('div','','records');
    for(const record of posts){
      const card=node('article','','record');
      card.append(node('small',record.status==='published'?'Published · '+stamp(record.publishedAt):'Draft'),node('h3',record.en.title||record.hi.title));
      const actions=node('div','','actions');
      actions.append(button('Edit article',()=>editBlog(record)));
      if(record.status==='published')actions.append(link('Read on website ↗','https://www.bharatpatni.com/blog/?post='+encodeURIComponent(record.slug)));
      card.append(actions);list.append(card);
    }
    pane.append(list);
  }
  function editBlog(record){
    pane.replaceChildren();
    toolbar(record?'Edit article':'New article',[button('Back to articles',()=>change('blogs'))]);
    const slug=input(record?.slug||'',80);
    slug.pattern='[a-z0-9]+(?:-[a-z0-9]+)*';slug.required=true;slug.readOnly=!!record;
    const enTitle=input(record?.en.title||'',120),hiTitle=input(record?.hi.title||'',120);
    const enBody=area(record?.en.body||'',20000,11),hiBody=area(record?.hi.body||'',20000,11);
    hiTitle.lang=hiBody.lang='hi';
    if(!record)enTitle.addEventListener('change',()=>{
      if(!slug.value)slug.value=enTitle.value.toLowerCase().trim().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,80).replace(/-$/,'');
    });
    const editor=node('form');
    editor.addEventListener('input',()=>{draftDirty=true;});
    editor.append(label('Article URL slug',slug),node('p','Write in English, Hindi, or both. Use blank lines to separate paragraphs.'));
    const columns=node('div','','editor-grid');
    for(const [language,title,body] of [['English',enTitle,enBody],['हिन्दी',hiTitle,hiBody]]){
      const group=node('fieldset');group.append(node('legend',language),label('Title',title),label('Article text',body));columns.append(group);
    }
    editor.append(columns);
    const actions=node('div','','actions');
    const draft=button(record?.status==='published'?'Unpublish to draft':'Save draft',()=>save('draft'));
    const publish=button(record?.status==='published'?'Update live article':'Publish article',()=>save('published'),'primary');
    async function save(status){
      if(!editor.reportValidity())return;
      if(status==='published' && !confirm('Publish this article on the public website?'))return;
      if(record?.status==='published'&&status==='draft'&&!confirm('Move this public article back to drafts?'))return;
      draft.disabled=publish.disabled=true;
      try{await api('saveBlog',{slug:slug.value,version:record?.version||0,status,en:{title:enTitle.value,body:enBody.value},hi:{title:hiTitle.value,body:hiBody.value}});draftDirty=false;await load();msg(status==='published'?'Article published.':'Draft saved.');}
      catch(e){msg(explain(e));draft.disabled=publish.disabled=false;}
    }
    editor.onsubmit=event=>event.preventDefault();
    actions.append(draft,publish);editor.append(actions);pane.append(editor);
  }
  function drawFeedback(items){
    pane.replaceChildren();
    const filters=node('div','','filter');
    for(const [key,title] of [['pending','Pending review'],['published','Published']]){
      const choice=button(title,()=>{testimonialView=key;load();});
      choice.setAttribute('aria-pressed',String(key===testimonialView));filters.append(choice);
    }
    toolbar('Testimonials',[filters,button('Refresh',load)]);
    if(!items.length){pane.append(node('p',testimonialView==='pending'?'No feedback is waiting for review.':'No testimonials are published.'));return;}
    const list=node('div','','records');
    for(const item of items){
      const card=node('article','','record');
      card.append(node('h3',item.name||'Customer'),node('p',item.message));
      const actions=node('div','','actions');
      function moderationButton(title,action,cls){return button(title,async()=>{
        if(!confirm(title+'?'))return;
        for(const control of actions.querySelectorAll('button'))control.disabled=true;
        try{await api(action,{id:item.id});await load();msg('Review saved.');}
        catch(e){msg(explain(e));for(const control of actions.querySelectorAll('button'))control.disabled=false;}
      },cls);}
      if(testimonialView==='published')actions.append(moderationButton('Unpublish testimonial','unpublishTestimonial'));
      else{
        actions.append(moderationButton('Decline','decline'));
        if(item.consent)actions.prepend(moderationButton('Approve and publish','approve','primary'));
        else card.append(node('small','Private feedback · publication permission not given'));
      }
      card.append(actions);list.append(card);
    }
    pane.append(list);
  }
  signIn.onsubmit=async event=>{
    event.preventDefault();
    const button=signIn.querySelector('button');button.disabled=true;msg('Signing in…');
    try{await auth.signInWithEmailAndPassword(signIn.elements.email.value.trim(),signIn.elements.password.value);signIn.reset();}
    catch{msg('Sign-in failed. Check your office email and password.');}
    finally{button.disabled=false;}
  };
  signOut.onclick=()=>auth.signOut().catch(e=>msg(explain(e)));
  for(const tab of tabs)tab.onclick=()=>change(tab.dataset.view);
  window.addEventListener('beforeunload',event=>{if(draftDirty){event.preventDefault();event.returnValue='';}});
  async function checkAccess(user){
    const version=++generation;
    pane.replaceChildren();draftDirty=false;
    workspace.hidden=true;signOut.hidden=!user;signIn.hidden=!!user;
    if(!user){msg('');return;}
    msg('Checking office access…');
    try{await api('staff');if(version!==generation)return;workspace.hidden=false;await load();}
    catch(e){
      if(version!==generation)return;
      msg(explain(e));
    }
  }
  auth.onAuthStateChanged(checkAccess);
})();
