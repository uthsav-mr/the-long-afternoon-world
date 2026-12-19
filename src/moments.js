const styles = `
  #moments {width:min(93vw,650px);padding:22px 24px 24px}
  #moments .line {display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}
  #moments h2 {margin:0;font-size:34px}
  #moments .sub {color:#716449;font-size:13px;margin:6px 0 20px}
  #moments .action {background:#404729;color:#fffbec;padding:11px 17px;border-radius:30px;font-size:14px}
  #moments .action:hover {background:#58603b}
  #moments button:disabled {opacity:.53;cursor:wait}
  #moments .contact {display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:18px}
  #moments .paper {margin:0;padding:10px 10px 8px;background:#fffbee;box-shadow:1px 3px 9px #33220419}
  #moments .frame {display:block;width:100%}
  #moments img {display:block;max-width:100%;max-height:43dvh;margin:auto}
  #moments .frame img {width:100%;aspect-ratio:3/2;object-fit:cover}
  #moments .caption {padding:10px 3px 4px}
  #moments h3 {font:normal 25px/1 GardenItalic,Georgia,serif;margin:0 0 5px}
  #moments time {color:#796949;font-size:12px}
  #moments .memo {margin:9px 0 3px;white-space:pre-wrap;overflow-wrap:anywhere;font-size:14px;line-height:1.5;user-select:text}
  #moments .links {margin-top:8px;border-top:1px solid #51402227;font-size:13px;gap:4px 10px}
  #moments .muted {padding:8px 0;color:#655b48}
  #moments .muted:hover {text-decoration:underline;text-underline-offset:4px}
  #moments .capture {margin:17px 0 14px}
  #moments textarea {display:block;width:100%;margin:12px 0 10px;resize:vertical;min-height:65px;border:none;
    border-bottom:1px solid #786e4e55;background:transparent;color:var(--dark);font:16px/1.45 GardenSans,sans-serif;
    user-select:text;padding:4px 0}
  #moments textarea:focus {outline:0;border-bottom-color:#845036}
  #moments .error {margin:12px 0 0;color:#8a4329;font-size:14px}
  #moments .earlier {display:block;margin:15px auto 0}
  #moments .empty {max-width:33ch;margin:26px auto;text-align:center;font:26px/1.18 GardenItalic,Georgia,serif}
  @media(max-width:560px){
    #moments {padding:16px}
    #moments .contact {grid-template-columns:minmax(0,1fr)}
    #moments h2 {font-size:30px}
    #moments .action {padding:10px 14px}
  }
`

function element(tag, className='', text='') {
  const el=document.createElement(tag)
  el.className=className
  el.textContent=text
  return el
}
function button(text, click, className='link') {
  const el=element('button',className,text)
  el.type='button'
  el.onclick=click
  return el
}

// Resolve only once the transaction commits, including writes that can fail
// after the individual request succeeds when the browser runs out of space.
function transaction(mode, run) {
  return new Promise((resolve,reject)=>{
    const request=indexedDB.open('rarepark-private-moments',1)
    request.onupgradeneeded=()=>request.result.createObjectStore('moments',{keyPath:'id',autoIncrement:true})
    request.onerror=()=>reject(request.error)
    request.onsuccess=()=>{
      const db=request.result
      try {
        const tx=db.transaction('moments',mode)
        tx.onabort=()=>reject(tx.error)
        tx.oncomplete=()=>resolve()
        run(tx.objectStore('moments'))
      } catch(error) {
        reject(error)
      } finally {
        db.close()
      }
    }
  })
}

const stamp=new Intl.DateTimeFormat(undefined,{
  day:'numeric',month:'short',year:'numeric',hour:'numeric',minute:'2-digit'
})

export function makeMoments({canvas,view,player,location,travel,notice,openPanel,closePanel,extra}) {
  const section=document.getElementById('moments')
  document.head.append(element('style','',styles))
  const urls=[]
  let revision=0
  let draft=null
  function reset() {
    revision++
    section.replaceChildren()
    for(const url of urls)URL.revokeObjectURL(url)
    urls.length=0
    section.parentElement.scrollTop=0
  }
  function error(message) {
    const el=element('p','error',message)
    el.setAttribute('role','alert')
    section.querySelector('.error')?.remove()
    section.append(el)
  }
  function print(item,thumb=false) {
    const figure=element('figure','paper')
    const img=element('img')
    img.alt='Garden view at '+item.name
    const url=URL.createObjectURL(item.photo)
    urls.push(url)
    img.src=url
    if(thumb) {
      const frame=button('',()=>{
        reset()
        const back=button('All moments',show)
        section.append(back,print(item))
      },'frame')
      frame.setAttribute('aria-label','View photo at '+item.name)
      frame.append(img)
      figure.append(frame)
    } else {
      figure.append(img)
    }
    const caption=element('figcaption','caption')
    const date=element('time','',stamp.format(item.date))
    date.dateTime=new Date(item.date).toISOString()
    caption.append(element('h3','',item.name),date)
    if(item.id) {
      if(item.note)caption.append(element('div','memo',item.note))
      const actions=element('div','line links')
      const go=button('Return here',()=>travel(item.pose,item.sitting))
      const remove=button('Delete',()=>{
        const cancel=button('Cancel',()=>actions.replaceChildren(go,remove),'muted')
        const confirm=button('Delete moment',async()=>{
          confirm.disabled=cancel.disabled=true
          const id=revision
          try {
            await transaction('readwrite',store=>store.delete(item.id))
            if(id===revision)show()
          } catch {
            if(id!==revision)return
            actions.replaceChildren(go,remove)
            error('Couldn’t delete the moment. Please try again.')
          }
        })
        actions.replaceChildren(cancel,confirm)
        cancel.focus({preventScroll:true})
      },'muted')
      actions.append(go,remove)
      caption.append(actions)
    }
    figure.append(caption)
    return figure
  }

  async function gallery() {
    const heading=element('div','line')
    heading.append(element('h2','','Moments'),button('Capture view',capture,'action'))
    const grid=element('div','contact')
    section.append(heading,element('div','sub','Saved privately in this browser.'),grid)
    const id=revision
    let lastKey
    async function loadMore() {
      const rows=[]
      let more=false
      try {
        await transaction('readonly',store=>{
          const range=lastKey?IDBKeyRange.upperBound(lastKey,true):null
          const request=store.openCursor(range,'prev')
          request.onsuccess=()=>{
            const cursor=request.result
            if(!cursor)return
            if(rows.length===6){more=true;return}
            rows.push(cursor.value)
            cursor.continue()
          }
        })
      } catch {
        if(id===revision)error('Can’t open your saved moments. Check that this browser allows site storage.')
        return
      }
      if(id!==revision)return
      for(const row of rows)grid.append(print(row,true))
      if(!grid.childElementCount) {
        section.append(element('p','empty','Capture a favourite view and come back to the same spot later.'))
      }
      if(more) {
        lastKey=rows.at(-1).id
        const earlier=button('Earlier moments',()=>{earlier.remove();loadMore()},'link earlier')
        section.append(earlier)
      }
    }
    await loadMore()
  }
  function compose(item) {
    const photo=print(item)
    photo.classList.add('capture')
    const note=element('textarea')
    note.rows=2
    note.maxLength=1000
    note.placeholder='Add a private note (optional)'
    note.setAttribute('aria-label','Private note, optional')
    note.value=item.note
    note.oninput=()=>{item.note=note.value}
    const actions=element('div','line')
    const discard=button('Discard',()=>{draft=null;show()},'muted')
    const save=button('Save moment',async()=>{
      item.saving=true
      save.disabled=discard.disabled=note.disabled=true
      save.textContent='Saving…'
      try {
        const {date,name,pose,sitting,photo,note:body}=item
        await transaction('readwrite',store=>store.add({date,name,pose,sitting,photo,note:body.trim()}))
        if(draft===item)draft=null
        if(!section.closest('[hidden]')) {
          closePanel()
          notice('Moment saved in this browser.')
        }
      } catch {
        item.saving=false
        item.issue='Couldn’t save this moment. Check this browser’s storage settings and free space.'
        show()
      }
    },'action')
    if(item.saving) {
      save.disabled=discard.disabled=note.disabled=true
      save.textContent='Saving…'
    }
    actions.append(discard,save)
    section.append(element('h2','','This moment'),photo,note,actions)
    if(item.issue)error(item.issue)
  }
  function show() {
    reset()
    if(!draft)return gallery()
    if(!draft.photo) {
      section.append(element('p','empty','Taking a photograph…'))
      return
    }
    compose(draft)
  }
  function capture() {
    if(!draft) {
      const {x,z,yaw,pitch,sitting}=player
      const item={date:Date.now(),name:location()||'The Long Afternoon',pose:[x,z,yaw,pitch,...extra()],sitting,note:''}
      draft=item
      function failed() {
        draft=null
        show()
        error('Couldn’t capture this view. Try again in a moment.')
      }
      try {
        view.render()
        canvas.toBlob(blob=>{
          if(!blob){failed();return}
          item.photo=blob
          show()
        },'image/jpeg',.92)
      } catch {
        draft=null
        notice('Couldn’t capture this view. Try again in a moment.')
        return
      }
    }
    if(section.closest('[hidden]'))openPanel('moments')
    else show()
  }
  return {show,capture}
}
