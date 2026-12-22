const SaveManager = {
  KEY: "souls.save.v1",
  UNREADABLE_KEY: "souls.save.v1.unreadable",
  VERSION: 1,
  CHAPTERS: ["famine"],

  campaign: null,
  persistent: true,
  inspect() {
    let raw;
    try {
      raw = localStorage.getItem(this.KEY);
    } catch (e) {
      return { status: "unavailable", error: e };
    }
    if (raw === null) return { status: "none" };
    let data;
    try {
      data = JSON.parse(raw);
    } catch (e) {
      return { status: "corrupt", raw, error: e };
    }
    const problem = this.validate(data);
    return problem ? { status: "corrupt", raw, error: new Error(problem) } : { status: "ok", data };
  },

  validate(data) {
    if (!data || typeof data !== "object") return "not an object";
    if (data.version !== this.VERSION) return "unsupported version " + data.version;
    if (typeof data.campaignId !== "string") return "missing campaignId";
    if (!this.CHAPTERS.includes(data.chapter)) return "unknown chapter " + data.chapter;
    if (typeof data.parryDeathUsed !== "boolean") return "missing parryDeathUsed";
    if (!Array.isArray(data.completedChapters) || !data.completedChapters.every((c) => this.CHAPTERS.includes(c))) {
      return "invalid completedChapters";
    }
    const state = data.chapters && data.chapters[data.chapter];
    if (!state || typeof state !== "object") return "missing chapter state";
    if (!Number.isInteger(state.seed) || state.seed < 0) return "invalid seed";
    if (typeof state.checkpointId !== "string") return "missing checkpointId";
    if (state.rooms !== null) {
      if (!Array.isArray(state.rooms) || state.rooms.length === 0) return "invalid rooms";
      const ids = new Set();
      for (const room of state.rooms) {
        if (!room || typeof room.id !== "string" || typeof room.template !== "string") return "invalid room entry";
        if (ids.has(room.id)) return "duplicate room id " + room.id;
        ids.add(room.id);
      }
    }
    return null;
  },

  startNewCampaign() {
    const existing = this.inspect();
    let canReplace = true;
    if (existing.status === "corrupt") {
      try {
        localStorage.setItem(this.UNREADABLE_KEY, existing.raw);
      } catch (e) {
        canReplace = false;
        console.warn("Could not back up the unreadable save, so it is left untouched and this journey will not be saved:", e);
      }
    }
    const now = new Date().toISOString();
    this.campaign = {
      version: this.VERSION,
      campaignId: now + "-" + Math.floor(Math.random() * 1e9).toString(36),
      createdAt: now,
      updatedAt: now,
      chapter: "famine",
      completedChapters: [],
      parryDeathUsed: false,
      rests: 0,
      chapters: {
        famine: {
          seed: Math.floor(Math.random() * 0xffffffff),
          rooms: null,
          checkpointId: "famine-start",
          flags: {},
          claimedRewards: {},
        },
      },
    };
    this.persistent = canReplace;
    if (canReplace) this.write({ replace: true });
    return this.campaign;
  },

  continueCampaign() {
    const save = this.inspect();
    if (save.status !== "ok") return false;
    this.campaign = save.data;
    this.persistent = true;
    return true;
  },

  chapterState() {
    return this.campaign.chapters[this.campaign.chapter];
  },

  write({ replace = false } = {}) {
    if (!this.campaign || !this.persistent) return false;
    if (!replace) {
      const stored = this.inspect();
      if (stored.status === "ok" && stored.data.campaignId !== this.campaign.campaignId) {
        return this.stopSaving("Another journey was started elsewhere; this one is no longer saved.");
      }
      if (stored.status === "corrupt") {
        return this.stopSaving("The stored save is unreadable; it is left untouched and this journey is not saved.");
      }
      if (stored.status === "ok") {
        const mine = this.campaign.rests || 0;
        const theirs = stored.data.rests || 0;
        if (theirs > mine) {
          this.campaign.rests = theirs;
          this.campaign.parryDeathUsed = stored.data.parryDeathUsed;
        } else if (theirs === mine) {
          this.campaign.parryDeathUsed = this.campaign.parryDeathUsed || stored.data.parryDeathUsed;
        }
      }
    }
    this.campaign.updatedAt = new Date().toISOString();
    try {
      localStorage.setItem(this.KEY, JSON.stringify(this.campaign));
      return true;
    } catch (e) {
      return this.stopSaving("Progress could not be saved; it is kept for this session only.", e);
    }
  },

  stopSaving(reason, error) {
    this.persistent = false;
    console.warn(reason, error || "");
    return false;
  },

  rest() {
    if (!this.campaign) return false;
    this.campaign.rests = (this.campaign.rests || 0) + 1;
    this.campaign.parryDeathUsed = false;
    this.chapterState().slain = [];
    return this.write();
  },

  isSlain(id) {
    const st = this.campaign && this.chapterState();
    return !!(st && Array.isArray(st.slain) && st.slain.includes(id));
  },

  markSlain(id) {
    if (!id || !this.campaign || this.isSlain(id)) return false;
    const st = this.chapterState();
    st.slain = Array.isArray(st.slain) ? st.slain.concat(id) : [id];
    return this.write();
  },

  clearSlain() {
    const st = this.campaign && this.chapterState();
    if (!st || !Array.isArray(st.slain) || !st.slain.length) return false;
    st.slain = [];
    return this.write();
  },

  getFlag(flagKey) {
    if (!flagKey || !this.campaign) return false;
    const st = this.chapterState();
    return !!(st && st.flags && st.flags[flagKey]);
  },

  setFlag(flagKey, val = true) {
    if (!flagKey || !this.campaign) return false;
    const st = this.chapterState();
    if (!st) return false;
    if (!st.flags || typeof st.flags !== "object") st.flags = {};
    st.flags[flagKey] = !!val;
    return this.write();
  },

  hasClaimedReward(id) {
    if (!id || !this.campaign) return false;
    const st = this.chapterState();
    return !!(st && st.claimedRewards && st.claimedRewards[id]);
  },

  claimReward(id) {
    if (!id || !this.campaign) return false;
    const st = this.chapterState();
    if (!st) return false;
    if (st.claimedRewards && st.claimedRewards[id]) return false;
    if (!st.claimedRewards || typeof st.claimedRewards !== "object") st.claimedRewards = {};
    st.claimedRewards[id] = true;
    this.write();
    return true;
  },

  completeChapter(chapterId = "famine") {
    if (!this.campaign || !this.CHAPTERS.includes(chapterId)) return false;
    if (!Array.isArray(this.campaign.completedChapters)) this.campaign.completedChapters = [];
    if (!this.campaign.completedChapters.includes(chapterId)) {
      this.campaign.completedChapters.push(chapterId);
    }
    return this.write();
  },

  isChapterCompleted(chapterId = "famine") {
    return !!(
      this.campaign &&
      Array.isArray(this.campaign.completedChapters) &&
      this.campaign.completedChapters.includes(chapterId)
    );
  },
};
