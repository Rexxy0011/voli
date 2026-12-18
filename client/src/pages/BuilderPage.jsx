import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Loader2 } from 'lucide-react';
import { projectAPI } from '../api/api';
import { useAppContext } from '../context/AppContext';
import BuilderHeader from '../components/BuilderHeader';
import BuilderSidebar from '../components/BuilderSidebar';
import BuildProgressCard from '../components/BuildProgressCard';
import SandpackWorkspace from '../components/SandpackWorkspace';
import VersionHistoryDrawer from '../components/VersionHistoryDrawer';
import ThemePanelDrawer from '../components/ThemePanelDrawer';
import CodeDiffModal from '../components/CodeDiffModal';
import VisualInspectorPopover from '../components/VisualInspectorPopover';
import VoiceCoBuilderPanel from '../components/VoiceCoBuilderPanel';
import VoiceWidgetDrawer from '../components/VoiceWidgetDrawer';
import AnalyticsDrawer from '../components/AnalyticsDrawer';
import SecurityScanModal from '../components/SecurityScanModal';
import DeployIntegrationsModal from '../components/DeployIntegrationsModal';
import DatabaseDrawer from '../components/DatabaseDrawer';
import SeoDomainDrawer from '../components/SeoDomainDrawer';
import ProjectSettingsModal from '../components/ProjectSettingsModal';
import ReviewQueueDrawer from '../components/ReviewQueueDrawer';

export default function BuilderPage() {
  const { id } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const {
    activeProject,
    setActiveProject,
    loadingActiveProject,
    loadProject,
    selectedProvider,
    selectedModel,
    setViewport,
    duplicateProject,
    deleteProject,
  } = useAppContext();

  const [savingState, setSavingState] = useState('idle');
  const [chatSending, setChatSending] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [syncKey, setSyncKey] = useState(0);
  const [externalPromptDraft, setExternalPromptDraft] = useState('');

  // Feature Panels & Modals
  const [versionsOpen, setVersionsOpen] = useState(false);
  const [restoringVersion, setRestoringVersion] = useState(null);
  const [savingSnapshot, setSavingSnapshot] = useState(false);

  const [themeOpen, setThemeOpen] = useState(false);
  const [applyingTheme, setApplyingTheme] = useState(false);

  const [diffOpen, setDiffOpen] = useState(false);

  const [selectMode, setSelectMode] = useState(false);
  const [selectedElement, setSelectedElement] = useState(null);
  const [applyingVisualEdit, setApplyingVisualEdit] = useState(false);

  const [activePage, setActivePage] = useState('home');
  const [addingPage, setAddingPage] = useState(false);

  const [fixingError, setFixingError] = useState(false);

  const [voiceCoBuilderOpen, setVoiceCoBuilderOpen] = useState(false);
  const [voiceWidgetOpen, setVoiceWidgetOpen] = useState(false);
  const [savingVoiceWidget, setSavingVoiceWidget] = useState(false);

  const [analyticsOpen, setAnalyticsOpen] = useState(false);
  const [refreshingAnalytics, setRefreshingAnalytics] = useState(false);

  const [securityOpen, setSecurityOpen] = useState(false);
  const [securityScan, setSecurityScan] = useState(null);
  const [scanningSecurity, setScanningSecurity] = useState(false);
  const [fixingSecurity, setFixingSecurity] = useState(false);

  const [deployOpen, setDeployOpen] = useState(false);
  const [deployInitialTab, setDeployInitialTab] = useState('github');

  const [databaseOpen, setDatabaseOpen] = useState(false);
  const [seoOpen, setSeoOpen] = useState(false);
  const [settingsModal, setSettingsModal] = useState({ open: false, tab: 'general' });

  // Client Pin-to-Code Review Queue
  const [reviewOpen, setReviewOpen] = useState(false);
  const [showPinsOnCanvas, setShowPinsOnCanvas] = useState(false);
  const [activeReviewPinId, setActiveReviewPinId] = useState(null);
  const [applyingPinId, setApplyingPinId] = useState(null);
  const [applyingAllPins, setApplyingAllPins] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [refreshingReview, setRefreshingReview] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const loaded = await loadProject(id);
      if (!loaded && !cancelled) {
        navigate('/workspace', { replace: true });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [id, loadProject, navigate]);

  // Auto-open Voice Co-Builder, Voice Widget, or Review Queue when deep-linked from Workspace
  useEffect(() => {
    const voiceAction = searchParams.get('voice');
    const panelAction = searchParams.get('panel');
    if (voiceAction === 'cobuilder') {
      setVoiceCoBuilderOpen(true);
      setSearchParams({}, { replace: true });
    } else if (voiceAction === 'widget') {
      setVoiceWidgetOpen(true);
      setSearchParams({}, { replace: true });
    } else if (panelAction === 'review') {
      setReviewOpen(true);
      setShowPinsOnCanvas(true);
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  // Live background sync so client pins dropped on /review/:id appear in Studio automatically
  useEffect(() => {
    if (!id || activeProject?.status !== 'completed') return undefined;
    const timer = setInterval(() => {
      if (
        document.visibilityState === 'visible' &&
        !chatSending &&
        !applyingPinId &&
        !applyingAllPins &&
        savingState === 'idle'
      ) {
        loadProject(id, { silent: true });
      }
    }, 8000);
    return () => clearInterval(timer);
  }, [id, activeProject?.status, chatSending, applyingPinId, applyingAllPins, savingState, loadProject]);

  // 1.5s live polling while AI agent is planning / building files
  const status = activeProject?.status;
  useEffect(() => {
    if (!id || (status !== 'pending' && status !== 'generating')) return undefined;

    const interval = setInterval(async () => {
      const latest = await loadProject(id, { silent: true });
      if (latest?.status === 'completed') {
        setSyncKey((k) => k + 1);
      }
    }, 1500);

    return () => clearInterval(interval);
  }, [id, status, loadProject]);

  const bumpSync = () => setSyncKey((k) => k + 1);

  const handleAutoSave = useCallback(
    async (files) => {
      if (!id) return;
      setSavingState('saving');
      try {
        const data = await projectAPI.updateFiles(id, { files });
        setActiveProject(data.project);
        setSavingState('saved');
        setTimeout(() => setSavingState('idle'), 2000);
      } catch {
        setSavingState('idle');
        toast.error('Failed to autosave code changes');
      }
    },
    [id, setActiveProject]
  );

  const handleSendChat = async (
    prompt,
    { referenceImage, attachments = [], source = 'text' } = {}
  ) => {
    setChatSending(true);
    try {
      const firstImage =
        referenceImage ||
        attachments.find((a) => a.kind === 'image' && a.dataUrl)?.dataUrl ||
        undefined;
      const data = await projectAPI.chat(id, {
        prompt,
        referenceImage: firstImage,
        attachments: attachments.length > 0 ? attachments : undefined,
        source,
        provider: selectedProvider === 'auto' ? undefined : selectedProvider,
        model: selectedModel === 'auto' ? undefined : selectedModel,
      });
      setActiveProject(data.project);
      bumpSync();
      toast.success('Updated by Voli');
    } catch (err) {
      toast.error(err?.response?.data?.message || 'AI update failed');
    } finally {
      setChatSending(false);
    }
  };

  const handleSendDiscuss = async (prompt, { attachments = [] } = {}) => {
    setChatSending(true);
    try {
      const data = await projectAPI.discuss(id, {
        prompt,
        attachments: attachments.length > 0 ? attachments : undefined,
        provider: selectedProvider === 'auto' ? undefined : selectedProvider,
        model: selectedModel === 'auto' ? undefined : selectedModel,
      });
      setActiveProject(data.project);
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Discussion failed');
    } finally {
      setChatSending(false);
    }
  };

  const handleAutoFixError = async (errorMessage) => {
    setFixingError(true);
    try {
      const data = await projectAPI.fixError(id, {
        errorMessage,
        provider: selectedProvider === 'auto' ? undefined : selectedProvider,
        model: selectedModel === 'auto' ? undefined : selectedModel,
      });
      setActiveProject(data.project);
      bumpSync();
      toast.success('Error auto-fixed by Voli');
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Auto-fix failed');
    } finally {
      setFixingError(false);
    }
  };

  const handleApplyTheme = async (themeConfig) => {
    setApplyingTheme(true);
    try {
      const data = await projectAPI.updateTheme(id, themeConfig);
      setActiveProject(data.project);
      bumpSync();
      toast.success('Global theme applied across website!');
      setThemeOpen(false);
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to apply theme');
    } finally {
      setApplyingTheme(false);
    }
  };

  const handleApplyVisualEdit = async (payload) => {
    setApplyingVisualEdit(true);
    try {
      const data = await projectAPI.visualEdit(id, {
        ...payload,
        overrideProvider: selectedProvider === 'auto' ? undefined : selectedProvider,
      });
      setActiveProject(data.project);
      bumpSync();
      setSelectedElement(null);
      toast.success('Visual change applied!');
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not apply visual edit');
    } finally {
      setApplyingVisualEdit(false);
    }
  };

  const handleAddPage = async (pageName) => {
    setAddingPage(true);
    try {
      const data = await projectAPI.addPage(id, {
        pageName,
        overrideProvider: selectedProvider === 'auto' ? undefined : selectedProvider,
      });
      setActiveProject(data.project);
      bumpSync();
      const slug = pageName.toLowerCase().replace(/[^a-z0-9]+/g, '-');
      setActivePage(slug);
      toast.success(`Added /${slug} page!`);
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not add page');
    } finally {
      setAddingPage(false);
    }
  };

  const handleSaveVoiceWidget = async (widgetConfig) => {
    setSavingVoiceWidget(true);
    try {
      const data = await projectAPI.updateVoiceWidget(id, widgetConfig);
      setActiveProject(data.project);
      bumpSync();
      toast.success(
        widgetConfig.enabled
          ? 'Embedded AI Voice & Chat Assistant into website!'
          : 'Voice Assistant widget disabled.'
      );
      setVoiceWidgetOpen(false);
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not save voice widget');
    } finally {
      setSavingVoiceWidget(false);
    }
  };

  const handleRunSecurityScan = async () => {
    setScanningSecurity(true);
    try {
      const data = await projectAPI.securityScan(id);
      setSecurityScan(data.scan);
      if (data.project) setActiveProject(data.project);
    } catch {
      toast.error('Security scan failed');
    } finally {
      setScanningSecurity(false);
    }
  };

  const handleOpenSecurity = async () => {
    setSecurityOpen(true);
    setSecurityScan(activeProject?.lastSecurityScan || null);
    await handleRunSecurityScan();
  };

  const handleAutoFixSecurity = async () => {
    setFixingSecurity(true);
    try {
      const data = await projectAPI.securityFix(id, {
        provider: selectedProvider === 'auto' ? undefined : selectedProvider,
      });
      setSecurityScan(data.scan);
      setActiveProject(data.project);
      bumpSync();
      toast.success('Security issues auto-fixed!');
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Security auto-fix failed');
    } finally {
      setFixingSecurity(false);
    }
  };

  const handleRefreshAnalytics = async () => {
    setRefreshingAnalytics(true);
    await loadProject(id, { silent: true });
    setRefreshingAnalytics(false);
  };

  const handleRefreshReview = async () => {
    setRefreshingReview(true);
    await loadProject(id, { silent: true });
    setRefreshingReview(false);
  };

  const handleApplyReviewPin = async (pin) => {
    if (!pin || applyingPinId || applyingAllPins) return;
    setApplyingPinId(pin.id);
    try {
      const data = await projectAPI.applyReviewPin(id, pin.id, {
        provider: selectedProvider === 'auto' ? undefined : selectedProvider,
        model: selectedModel === 'auto' ? undefined : selectedModel,
      });
      setActiveProject(data.project);
      bumpSync();
      toast.success(`Resolved Client Pin #${pin.number} in v${data.project?.currentVersion}!`);
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not apply review pin.');
    } finally {
      setApplyingPinId(null);
    }
  };

  const handleApplyAllReviewPins = async () => {
    if (applyingAllPins || applyingPinId) return;
    setApplyingAllPins(true);
    try {
      const data = await projectAPI.applyAllReviewPins(id, {
        provider: selectedProvider === 'auto' ? undefined : selectedProvider,
        model: selectedModel === 'auto' ? undefined : selectedModel,
      });
      setActiveProject(data.project);
      bumpSync();
      toast.success(
        `Applied ${data.appliedCount} client pin${data.appliedCount === 1 ? '' : 's'}!`
      );
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not apply open pins.');
    } finally {
      setApplyingAllPins(false);
    }
  };

  const handleFocusReviewPin = (pin) => {
    if (!pin) return;
    setShowPinsOnCanvas(true);
    setActiveReviewPinId(pin.id);
  };

  const handleTogglePublish = async (nextState) => {
    setPublishing(true);
    try {
      const data = await projectAPI.togglePublish(id, nextState);
      setActiveProject(data.project);
      if (data.scan) setSecurityScan(data.scan);
      toast.success(
        data.project.isPublished
          ? `Website published! Security Score: ${data.scan?.score ?? 100}/100`
          : 'Website unpublished.'
      );
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to update publish status');
    } finally {
      setPublishing(false);
    }
  };

  const handleRetryBuild = async () => {
    setRetrying(true);
    try {
      const data = await projectAPI.retry(
        id,
        selectedProvider === 'auto' ? undefined : selectedProvider,
        selectedModel === 'auto' ? undefined : selectedModel
      );
      setActiveProject(data.project);
      toast.success('Restarted build');
    } catch {
      toast.error('Failed to retry generation');
    } finally {
      setRetrying(false);
    }
  };

  const handleCancelBuild = async () => {
    if (cancelling) return;
    setCancelling(true);
    try {
      const data = await projectAPI.cancelBuild(id);
      if (data?.project) setActiveProject(data.project);
      toast.success('Build stopped. Your credits have been refunded if it was still running.');
    } catch {
      toast.error('Could not stop build');
    } finally {
      setCancelling(false);
    }
  };

  const handleDuplicateCurrent = async (projectId) => {
    const cloned = await duplicateProject(projectId);
    if (cloned?._id) {
      navigate(`/builder/${cloned._id}`);
    }
  };

  const handleDeleteCurrent = async (projectId) => {
    await deleteProject(projectId);
    navigate('/workspace', { replace: true });
  };

  const handleRestoreVersion = async (versionNumber) => {
    setRestoringVersion(versionNumber);
    try {
      const data = await projectAPI.restoreVersion(id, versionNumber);
      setActiveProject(data.project);
      bumpSync();
      toast.success(`Restored to v${versionNumber}`);
      setVersionsOpen(false);
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to restore version');
    } finally {
      setRestoringVersion(null);
    }
  };

  const handleSaveSnapshot = async () => {
    if (!activeProject?.files) return;
    setSavingSnapshot(true);
    try {
      const data = await projectAPI.updateFiles(id, {
        files: activeProject.files,
        createSnapshot: true,
      });
      setActiveProject(data.project);
      toast.success(`Saved snapshot v${data.project.currentVersion}`);
    } catch {
      toast.error('Failed to save snapshot');
    } finally {
      setSavingSnapshot(false);
    }
  };

  if (loadingActiveProject && !activeProject) {
    return (
      <div className="h-screen flex items-center justify-center bg-slate-50 text-slate-600">
        <div className="flex flex-col items-center gap-3">
          <Loader2 size={24} className="animate-spin text-[#bb112a]" />
          <span className="text-xs font-medium">Opening Builder workspace...</span>
        </div>
      </div>
    );
  }

  const isBuildingOrFailed =
    !activeProject ||
    activeProject.status === 'pending' ||
    activeProject.status === 'generating' ||
    activeProject.status === 'failed';

  return (
    <div className="h-screen w-screen overflow-hidden flex flex-col bg-[#F5F4F0]">
      <BuilderHeader
        project={activeProject}
        savingState={savingState}
        onTogglePublish={handleTogglePublish}
        publishing={publishing}
        onOpenVersions={() => setVersionsOpen(true)}
        onOpenTheme={() => setThemeOpen(true)}
        onOpenDiff={() => setDiffOpen(true)}
        onOpenVoiceCoBuilder={() => setVoiceCoBuilderOpen((v) => !v)}
        onOpenVoiceWidget={() => setVoiceWidgetOpen(true)}
        onOpenAnalytics={async () => {
          setAnalyticsOpen(true);
          await loadProject(id, { silent: true });
        }}
        onOpenSecurity={handleOpenSecurity}
        onOpenDeploy={(initialTab) => {
          setDeployInitialTab(initialTab);
          setDeployOpen(true);
        }}
        onOpenDatabase={() => setDatabaseOpen(true)}
        onOpenSeo={() => setSeoOpen(true)}
        onOpenSettings={(tab = 'general') => setSettingsModal({ open: true, tab })}
        onOpenReview={async () => {
          setReviewOpen(true);
          setShowPinsOnCanvas(true);
          await loadProject(id, { silent: true });
        }}
        sidebarCollapsed={sidebarCollapsed}
        onToggleSidebar={() => setSidebarCollapsed((c) => !c)}
      />

      <div className="flex-1 min-h-0 flex overflow-hidden">
        {!sidebarCollapsed && (
          <BuilderSidebar
            project={activeProject}
            onSendChat={handleSendChat}
            onSendDiscuss={handleSendDiscuss}
            chatSending={chatSending}
            onOpenVoiceCoBuilder={() => setVoiceCoBuilderOpen((v) => !v)}
            onOpenDiff={() => setDiffOpen(true)}
            onRestoreVersion={handleRestoreVersion}
            onCancelBuild={handleCancelBuild}
            externalPromptDraft={externalPromptDraft}
            onConsumePromptDraft={() => setExternalPromptDraft('')}
          />
        )}

        {isBuildingOrFailed ? (
          <BuildProgressCard
            project={activeProject}
            onRetry={handleRetryBuild}
            retrying={retrying}
            onCancelBuild={handleCancelBuild}
            cancelling={cancelling}
            sidebarCollapsed={sidebarCollapsed}
          />
        ) : (
          <SandpackWorkspace
            project={activeProject}
            onAutoSave={handleAutoSave}
            syncKey={syncKey}
            selectMode={selectMode}
            onToggleSelectMode={() => {
              setSelectMode((s) => {
                if (s) setSelectedElement(null);
                return !s;
              });
            }}
            onElementSelect={(el) => setSelectedElement(el)}
            activePage={activePage}
            onSelectPage={setActivePage}
            onAddPage={handleAddPage}
            addingPage={addingPage}
            onAutoFixError={handleAutoFixError}
            fixingError={fixingError}
            reviewPins={activeProject?.reviewPins || []}
            showReviewPins={showPinsOnCanvas}
            activePinId={activeReviewPinId}
            onSelectReviewPin={(pin) => {
              setActiveReviewPinId(pin.id);
              setReviewOpen(true);
            }}
            sidebarCollapsed={sidebarCollapsed}
          />
        )}
      </div>

      {/* Interactive Overlays, Drawers & Modals */}
      <ReviewQueueDrawer
        open={reviewOpen}
        onClose={() => setReviewOpen(false)}
        project={activeProject}
        onProjectUpdate={(updated) => setActiveProject(updated)}
        onApplyPin={handleApplyReviewPin}
        onApplyAllPins={handleApplyAllReviewPins}
        applyingPinId={applyingPinId}
        applyingAll={applyingAllPins}
        showPinsOnCanvas={showPinsOnCanvas}
        onTogglePinsOnCanvas={() => setShowPinsOnCanvas((s) => !s)}
        activePinId={activeReviewPinId}
        onFocusPin={handleFocusReviewPin}
        onRefresh={handleRefreshReview}
        refreshing={refreshingReview}
        onPromptVoli={(draft) => setExternalPromptDraft(draft)}
      />

      <DatabaseDrawer
        open={databaseOpen}
        onClose={() => setDatabaseOpen(false)}
        project={activeProject}
        onProjectUpdate={(updated) => setActiveProject(updated)}
        onPromptVoli={(draft) => setExternalPromptDraft(draft)}
      />

      <SeoDomainDrawer
        open={seoOpen}
        onClose={() => setSeoOpen(false)}
        project={activeProject}
        onProjectUpdate={(updated) => setActiveProject(updated)}
      />

      <ProjectSettingsModal
        open={settingsModal.open}
        initialTab={settingsModal.tab}
        onClose={() => setSettingsModal((prev) => ({ ...prev, open: false }))}
        project={activeProject}
        onProjectUpdate={(updated) => setActiveProject(updated)}
        onDuplicate={handleDuplicateCurrent}
        onDelete={handleDeleteCurrent}
        onPromptVoli={(draft) => setExternalPromptDraft(draft)}
      />
      <VisualInspectorPopover
        elementInfo={selectedElement}
        onClose={() => setSelectedElement(null)}
        onApply={handleApplyVisualEdit}
        applying={applyingVisualEdit}
      />

      <VoiceCoBuilderPanel
        open={voiceCoBuilderOpen}
        onClose={() => setVoiceCoBuilderOpen(false)}
        project={activeProject}
        onRunVoiceEdit={(instruction) => handleSendChat(instruction, { source: 'voice' })}
        onSwitchViewport={(vp) => setViewport(vp)}
      />

      <VoiceWidgetDrawer
        open={voiceWidgetOpen}
        onClose={() => setVoiceWidgetOpen(false)}
        project={activeProject}
        onSaveWidget={handleSaveVoiceWidget}
        saving={savingVoiceWidget}
      />

      <ThemePanelDrawer
        open={themeOpen}
        onClose={() => setThemeOpen(false)}
        project={activeProject}
        onApplyTheme={handleApplyTheme}
        applying={applyingTheme}
      />

      <CodeDiffModal
        open={diffOpen}
        onClose={() => setDiffOpen(false)}
        project={activeProject}
      />

      <VersionHistoryDrawer
        open={versionsOpen}
        onClose={() => setVersionsOpen(false)}
        project={activeProject}
        onRestore={handleRestoreVersion}
        onSaveSnapshot={handleSaveSnapshot}
        onOpenDiff={() => setDiffOpen(true)}
        restoringVersion={restoringVersion}
        savingSnapshot={savingSnapshot}
      />

      <AnalyticsDrawer
        open={analyticsOpen}
        onClose={() => setAnalyticsOpen(false)}
        project={activeProject}
        onRefresh={handleRefreshAnalytics}
        refreshing={refreshingAnalytics}
      />

      <SecurityScanModal
        open={securityOpen}
        onClose={() => setSecurityOpen(false)}
        scan={securityScan}
        scanning={scanningSecurity}
        fixing={fixingSecurity}
        onRunScan={handleRunSecurityScan}
        onAutoFix={handleAutoFixSecurity}
        onPublish={() => handleTogglePublish(true)}
        isPublished={activeProject?.isPublished}
      />

      <DeployIntegrationsModal
        open={deployOpen}
        initialTab={deployInitialTab}
        onClose={() => setDeployOpen(false)}
        project={activeProject}
        onProjectUpdated={(updated) => setActiveProject(updated)}
      />
    </div>
  );
}
