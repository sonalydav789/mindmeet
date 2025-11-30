const App = {
  init(){
    if(!localStorage.getItem('mm_users')){
      const users = [{ id:'u1', name:'Sonal', email:'test@test.com', pass:'1234' }]
      localStorage.setItem('mm_users', JSON.stringify(users))
      localStorage.setItem('mm_current', JSON.stringify(null))
      localStorage.setItem('mm_groups', JSON.stringify([]))
      localStorage.setItem('mm_proposals', JSON.stringify([]))
    }
    this.requestNotificationPermission()
  },

  get(key){ return JSON.parse(localStorage.getItem(key) || 'null') },
  set(key, v){ localStorage.setItem(key, JSON.stringify(v)) },

  current(){ return this.get('mm_current') },
  setCurrent(u){ this.set('mm_current', u) },

  login(email, pass){
    const users = this.get('mm_users') || []
    const u = users.find(x => x.email === email && x.pass === pass)
    if(!u) throw new Error('invalid')
    this.setCurrent(u)
    return u
  },

  signup(name, email, pass){
    const users = this.get('mm_users') || []
    if(users.find(x=>x.email===email)) throw new Error("exists")
    const u = { id:'u'+Date.now(), name, email, pass }
    users.push(u)
    this.set('mm_users', users)
    this.setCurrent(u)
    return u
  },

  logout(){ this.setCurrent(null) },

  getGroups(){ return this.get('mm_groups') || [] },
  saveGroups(g){ this.set('mm_groups', g) },

  createGroup(name, description){
    const groups = this.getGroups()
    const cur = this.current()
    const g = { id:"g"+Date.now(), name, description, owner:cur.id, members:[cur.id] }
    groups.push(g)
    this.saveGroups(groups)
    return g
  },

  joinGroup(id){
    const groups = this.getGroups()
    const g = groups.find(x=>x.id===id)
    const cur = this.current()
    if(!g.members.includes(cur.id)) g.members.push(cur.id)
    this.saveGroups(groups)
    return g
  },

  findGroup(id){ return this.getGroups().find(x=>x.id===id) },

  getProposals(){ return this.get('mm_proposals') || [] },
  saveProposals(p){ this.set('mm_proposals', p) },

  createProposal(gid, title, desc, slots){
    const proposals = this.getProposals()
    const id = 'p'+Date.now()
    const p = { id, groupId:gid, title, description:desc, status:'open', slots:[] }
    slots.forEach(s=>{
      p.slots.push({
        id:'s'+Date.now()+Math.floor(Math.random()*1000),
        start:s.start,
        votes:[],
        votes_count:0,
        focus_score:this.computeFocusScore(s,0,1),
        reminder:false,
        status:'proposed'
      })
    })
    proposals.push(p)
    this.saveProposals(proposals)
    return p
  },

  getProposalsForGroup(gid){
    return this.getProposals().filter(p => p.groupId === gid)
  },

  findProposal(pid){
    return this.getProposals().find(x=>x.id===pid)
  },

  voteSlot(pid, sid){
    const proposals = this.getProposals()
    const p = proposals.find(x=>x.id===pid)
    const s = p.slots.find(a=>a.id===sid)
    const uid = this.current().id
    if(s.votes.includes(uid)) return 'already'
    s.votes.push(uid)
    s.votes_count = s.votes.length
    const g = this.findGroup(p.groupId)
    const size = g.members.length
    s.focus_score = this.computeFocusScore(s, s.votes_count, size)
    this.saveProposals(proposals)
    if(s.votes_count > Math.floor(size/2)) this.autoPickSlot(pid, sid)
    return s
  },

  autoPickSlot(pid, sid){
    const proposals = this.getProposals()
    const p = proposals.find(x=>x.id===pid)
    p.status = 'confirmed'
    p.confirmedSlot = sid
    p.slots.forEach(s=>{ s.status = s.id===sid ? 'confirmed' : 'proposed' })
    this.saveProposals(proposals)
    this.scheduleRemindersForSlot(p, sid)
  },

  confirmSlot(pid, sid){
    this.autoPickSlot(pid, sid)
  },

  setReminder(pid, sid){
    const proposals = this.getProposals()
    const p = proposals.find(x=>x.id===pid)
    const s = p.slots.find(a=>a.id===sid)
    s.reminder = true
    this.saveProposals(proposals)
    this.scheduleReminderForUser(p, s, this.current().id)
    return s
  },

  scheduleRemindersForSlot(proposal, sid){
    const slot = proposal.slots.find(s=>s.id===sid)
    const g = this.findGroup(proposal.groupId)
    g.members.forEach(uid => this.scheduleReminderForUser(proposal, slot, uid))
  },

  scheduleReminderForUser(proposal, slot, uid){
    const users = this.get('mm_users')
    const user = users.find(x=>x.id===uid)
    const start = new Date(slot.start).getTime()
    const now = Date.now()
    const lead = 60*60*1000
    const ms = start - lead - now
    if(ms <= 0) return
    setTimeout(()=>{
      const title = 'MindMeet: '+proposal.title+' starting soon'
      const body = new Date(slot.start).toLocaleString()
      if(Notification.permission==='granted'){
        new Notification(title, { body })
      } else {
        alert(title+'\n'+body)
      }
    }, ms)
  },

  computeFocusScore(slot, votes, size){
    const v = votes || 0
    const part = Math.min(1, v / Math.max(1,size))
    const h = slot ? new Date(slot.start).getHours() : 10
    const bonus = (h>=7&&h<=11)?0.2:(h>=16&&h<=20)?0.1:0
    const groupFactor = size<3?0.8:size<=6?1:0.9
    return Math.round((part*0.75 + bonus*0.15 + groupFactor*0.1)*100)
  },

  requestNotificationPermission(){
    if("Notification" in window && Notification.permission==="default"){
      Notification.requestPermission()
    }
  }
}

App.init()
