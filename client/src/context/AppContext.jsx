import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import {
  authAPI,
  billingAPI,
  projectAPI,
  registerBillingHandlers,
  setStoredToken,
} from '../api/api';

const AppContext = createContext(null);

export function AppProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loadingAuth, setLoadingAuth] = useState(true);
  const [systemStatus, setSystemStatus] = useState(null);

  const [projects, setProjects] = useState([]);
  const [loadingProjects, setLoadingProjects] = useState(false);

  const [activeProject, setActiveProject] = useState(null);
  const [loadingActiveProject, setLoadingActiveProject] = useState(false);
  const [activeFile, setActiveFile] = useState('/App.js');
  const [showCode, setShowCode] = useState(false);
  const [viewport, setViewport] = useState('desktop'); // 'desktop' | 'tablet' | 'mobile'
  const [selectedProvider, setSelectedProviderState] = useState(
    () => localStorage.getItem('voli_ai_provider') || 'auto'
  );
  const [selectedModel, setSelectedModelState] = useState(
    () => localStorage.getItem('voli_ai_model') || 'auto'
  );

  const setSelectedProvider = useCallback((provider) => {
    setSelectedProviderState(provider);
    try {
      localStorage.setItem('voli_ai_provider', provider);
    } catch {
      // ignore storage errors
    }
  }, []);

  const setSelectedModel = useCallback((model) => {
    setSelectedModelState(model);
    try {
      localStorage.setItem('voli_ai_model', model);
    } catch {
      // ignore storage errors
    }
  }, []);
  const [selectedVoice, setSelectedVoiceState] = useState(
    () => localStorage.getItem('voli_voice') || 'Kore'
  );
  const [selectedLanguage, setSelectedLanguageState] = useState(
    () => localStorage.getItem('voli_voice_lang') || 'en-US'
  );

  const setSelectedVoice = useCallback((voice) => {
    setSelectedVoiceState(voice);
    try {
      localStorage.setItem('voli_voice', voice);
    } catch {
      // ignore storage errors
    }
  }, []);

  const setSelectedLanguage = useCallback((lang) => {
    setSelectedLanguageState(lang);
    try {
      localStorage.setItem('voli_voice_lang', lang);
    } catch {
      // ignore storage errors
    }
  }, []);

  const [billingModal, setBillingModal] = useState({
    open: false,
    reason: '',
    initialTab: 'plans',
  });

  const openBillingModal = useCallback(
    ({ reason = '', initialTab = 'plans' } = {}) => {
      setBillingModal({ open: true, reason, initialTab });
    },
    []
  );

  const closeBillingModal = useCallback(() => {
    setBillingModal((prev) => ({ ...prev, open: false, reason: '' }));
  }, []);

  const syncBilling = useCallback((nextBilling) => {
    if (!nextBilling) return;
    setUser((prev) => (prev ? { ...prev, billing: nextBilling } : prev));
  }, []);

  useEffect(() => {
    registerBillingHandlers({
      onBillingUpdate: (nextBilling) => {
        syncBilling(nextBilling);
      },
      onBillingBlocked: (data) => {
        openBillingModal({
          reason:
            data?.message ||
            'Upgrade to Voli Pro or add extra credits to continue building.',
          initialTab: 'plans',
        });
      },
    });
  }, [syncBilling, openBillingModal]);

  const fetchSystemStatus = useCallback(async () => {
    try {
      const data = await projectAPI.getSystemStatus();
      setSystemStatus(data);
    } catch {
      // non-fatal
    }
  }, []);

  const checkAuth = useCallback(async () => {
    setLoadingAuth(true);
    try {
      const data = await authAPI.me();
      setUser(data.user || null);
    } catch {
      setUser(null);
      setStoredToken(null);
    } finally {
      setLoadingAuth(false);
    }
  }, []);

  useEffect(() => {
    checkAuth();
    fetchSystemStatus();
  }, [checkAuth, fetchSystemStatus]);

  const refreshBilling = useCallback(async () => {
    try {
      const data = await billingAPI.getMe();
      if (data?.billing) syncBilling(data.billing);
      return data;
    } catch {
      return null;
    }
  }, [syncBilling]);

  const subscribePlan = async (plan, billingCycle = 'annual') => {
    try {
      const data = await billingAPI.subscribe({ plan, billingCycle });
      if (data?.user) {
        setUser(data.user);
      } else if (data?.billing) {
        syncBilling(data.billing);
      }
      const nextCredits = data?.billing?.credits ?? data?.user?.billing?.credits;
      const planLabel = data?.billing?.planName || data?.user?.billing?.planName || plan;
      toast.success(
        typeof nextCredits === 'number'
          ? `Voli ${planLabel} is now active (${nextCredits} credits available).`
          : data?.message || 'Plan updated.'
      );
      setBillingModal((prev) => ({ ...prev, reason: '' }));
      return data;
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not update plan');
      throw err;
    }
  };

  const topupCredits = async (packId) => {
    try {
      const data = await billingAPI.topup(packId);
      if (data?.user) {
        setUser(data.user);
      } else if (data?.billing) {
        syncBilling(data.billing);
      }
      toast.success(data?.message || 'Credits added!');
      setBillingModal((prev) => ({ ...prev, reason: '' }));
      return data;
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not top up credits');
      throw err;
    }
  };

  const loadProjects = useCallback(async () => {
    setLoadingProjects(true);
    try {
      const data = await projectAPI.list();
      setProjects(data.projects || []);
    } catch (err) {
      if (err?.response?.status !== 401) {
        toast.error(err?.response?.data?.message || 'Failed to load projects');
      }
    } finally {
      setLoadingProjects(false);
    }
  }, []);

  const loadProject = useCallback(async (id, { silent = false } = {}) => {
    if (!id) return null;
    if (!silent) setLoadingActiveProject(true);
    try {
      const data = await projectAPI.getById(id);
      const proj = data.project || null;
      setActiveProject(proj);
      return proj;
    } catch (err) {
      if (!silent) {
        toast.error(err?.response?.data?.message || 'Failed to load project');
      }
      return null;
    } finally {
      if (!silent) setLoadingActiveProject(false);
    }
  }, []);

  const login = async ({ email, password }) => {
    const data = await authAPI.login({ email, password });
    setStoredToken(data.token);
    setUser(data.user);
    toast.success(`Welcome back, ${data.user.name}!`);
    return data.user;
  };

  const register = async ({ name, email, password }) => {
    const data = await authAPI.register({ name, email, password });
    setStoredToken(data.token);
    setUser(data.user);
    toast.success(`Account created! ${data.user?.billing?.credits ?? 25} free credits ready.`);
    return data.user;
  };

  const logout = async () => {
    try {
      await authAPI.logout();
    } catch {
      // ignore network error on logout
    }
    setStoredToken(null);
    setUser(null);
    setProjects([]);
    setActiveProject(null);
    closeBillingModal();
    toast.success('Signed out');
  };

  const createProject = async (prompt, referenceImage, attachments = []) => {
    const cleanAttachments = Array.isArray(attachments) ? attachments : [];
    const firstImage =
      referenceImage ||
      cleanAttachments.find((a) => a.kind === 'image' && a.dataUrl)?.dataUrl ||
      undefined;
    const data = await projectAPI.create({
      prompt,
      referenceImage: firstImage,
      attachments: cleanAttachments.length > 0 ? cleanAttachments : undefined,
      provider: selectedProvider === 'auto' ? undefined : selectedProvider,
      model: selectedModel === 'auto' ? undefined : selectedModel,
    });
    const project = data.project;
    if (data.billing) syncBilling(data.billing);
    setActiveProject(project);
    setProjects((prev) => [project, ...prev]);
    return project;
  };

  const renameProject = async (id, title) => {
    const data = await projectAPI.rename(id, title);
    const updated = data.project;
    setProjects((prev) => prev.map((p) => (p._id === id ? updated : p)));
    if (activeProject?._id === id) {
      setActiveProject(updated);
    }
    toast.success('Project renamed');
    return updated;
  };

  const duplicateProject = async (id) => {
    const data = await projectAPI.duplicate(id);
    const cloned = data.project;
    setProjects((prev) => [cloned, ...prev]);
    toast.success(`Duplicated as "${cloned.title}"`);
    return cloned;
  };

  const deleteProject = async (id) => {
    await projectAPI.remove(id);
    setProjects((prev) => prev.filter((p) => p._id !== id));
    if (activeProject?._id === id) {
      setActiveProject(null);
    }
    toast.success('Project deleted');
  };

  const value = {
    user,
    billing: user?.billing || null,
    billingModal,
    openBillingModal,
    closeBillingModal,
    refreshBilling,
    subscribePlan,
    topupCredits,
    loadingAuth,
    systemStatus,
    projects,
    loadingProjects,
    activeProject,
    setActiveProject,
    loadingActiveProject,
    activeFile,
    setActiveFile,
    showCode,
    setShowCode,
    viewport,
    setViewport,
    selectedProvider,
    setSelectedProvider,
    selectedModel,
    setSelectedModel,
    selectedVoice,
    setSelectedVoice,
    selectedLanguage,
    setSelectedLanguage,
    login,
    register,
    logout,
    loadProjects,
    loadProject,
    createProject,
    renameProject,
    duplicateProject,
    deleteProject,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useAppContext() {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useAppContext must be used inside AppProvider');
  }
  return ctx;
}
