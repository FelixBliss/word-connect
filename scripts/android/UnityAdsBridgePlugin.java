package com.blissinnovation.wordconnect;

import android.app.Activity;
import android.content.pm.ApplicationInfo;
import android.graphics.Color;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.FrameLayout;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.PluginMethod;
import com.unity3d.ads.IUnityAdsInitializationListener;
import com.unity3d.ads.IUnityAdsLoadListener;
import com.unity3d.ads.IUnityAdsShowListener;
import com.unity3d.ads.UnityAds;
import com.unity3d.ads.UnityAdsShowOptions;
import com.unity3d.ads.UnityAdsLoadOptions;
import com.unity3d.services.banners.BannerErrorInfo;
import com.unity3d.services.banners.BannerView;
import com.unity3d.services.banners.UnityBannerSize;

import java.util.ArrayList;
import java.util.List;

@CapacitorPlugin(name = "UnityAdsBridge")
public class UnityAdsBridgePlugin extends Plugin {
    private static final String GAME_ID = "6257390";
    private static final String INTERSTITIAL_ID = "Interstitial_Android";
    private static final String REWARDED_ID = "Rewarded_Android";
    private static final String BANNER_ID = "Banner_android";

    private boolean initialized = false;
    private boolean initializing = false;
    private boolean adInProgress = false;
    private final List<PluginCall> initializationCalls = new ArrayList<>();
    private BannerView bannerView;
    private FrameLayout bannerContainer;
    private ViewGroup webViewParent;
    private ViewGroup.LayoutParams originalWebViewParams;

    @PluginMethod
    public void initialize(PluginCall call) {
        if (initialized || UnityAds.isInitialized()) {
            initialized = true;
            call.resolve();
            return;
        }
        initializationCalls.add(call);
        if (initializing) return;
        initializing = true;

        boolean testMode = (getContext().getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0;
        UnityAds.initialize(getContext(), GAME_ID, testMode,
            new IUnityAdsInitializationListener() {
                @Override
                public void onInitializationComplete() {
                    initialized = true;
                    initializing = false;
                    resolveInitializationCalls();
                }

                @Override
                public void onInitializationFailed(UnityAds.UnityAdsInitializationError error, String message) {
                    initialized = false;
                    initializing = false;
                    rejectInitializationCalls(error + ": " + message);
                }
            });
    }

    private void resolveInitializationCalls() {
        for (PluginCall pending : new ArrayList<>(initializationCalls)) pending.resolve();
        initializationCalls.clear();
    }

    private void rejectInitializationCalls(String message) {
        for (PluginCall pending : new ArrayList<>(initializationCalls)) pending.reject(message);
        initializationCalls.clear();
    }

    @PluginMethod
    public void showInterstitial(PluginCall call) {
        if (!initialized) {
            call.resolve(adResult(false, false, "not-initialized"));
            return;
        }
        if (adInProgress) {
            call.resolve(adResult(false, false, "another-ad-is-showing"));
            return;
        }
        adInProgress = true;
        UnityAds.load(INTERSTITIAL_ID, new UnityAdsLoadOptions(), new IUnityAdsLoadListener() {
            @Override
            public void onUnityAdsAdLoaded(String placementId) {
                Activity activity = getActivity();
                if (activity == null) {
                    adInProgress = false;
                    call.resolve(adResult(false, false, "activity-unavailable"));
                    return;
                }
                activity.runOnUiThread(() -> UnityAds.show(activity, INTERSTITIAL_ID,
                    new UnityAdsShowOptions(), new IUnityAdsShowListener() {
                        @Override public void onUnityAdsShowFailure(String id, UnityAds.UnityAdsShowError error, String message) {
                            adInProgress = false;
                            call.resolve(adResult(false, false, error + ": " + message));
                        }
                        @Override public void onUnityAdsShowStart(String id) { }
                        @Override public void onUnityAdsShowClick(String id) { }
                        @Override public void onUnityAdsShowComplete(String id, UnityAds.UnityAdsShowCompletionState state) {
                            adInProgress = false;
                            call.resolve(adResult(true, false, state.name()));
                        }
                    }));
            }

            @Override
            public void onUnityAdsFailedToLoad(String placementId, UnityAds.UnityAdsLoadError error, String message) {
                adInProgress = false;
                call.resolve(adResult(false, false, error + ": " + message));
            }
        });
    }

    @PluginMethod
    public void showRewarded(PluginCall call) {
        if (!initialized) {
            call.resolve(adResult(false, false, "not-initialized"));
            return;
        }
        if (adInProgress) {
            call.resolve(adResult(false, false, "another-ad-is-showing"));
            return;
        }
        adInProgress = true;
        UnityAds.load(REWARDED_ID, new UnityAdsLoadOptions(), new IUnityAdsLoadListener() {
            @Override
            public void onUnityAdsAdLoaded(String placementId) {
                Activity activity = getActivity();
                if (activity == null) {
                    adInProgress = false;
                    call.resolve(adResult(false, false, "activity-unavailable"));
                    return;
                }
                activity.runOnUiThread(() -> UnityAds.show(activity, REWARDED_ID,
                    new UnityAdsShowOptions(), new IUnityAdsShowListener() {
                        @Override public void onUnityAdsShowFailure(String id, UnityAds.UnityAdsShowError error, String message) {
                            adInProgress = false;
                            call.resolve(adResult(false, false, error + ": " + message));
                        }
                        @Override public void onUnityAdsShowStart(String id) { }
                        @Override public void onUnityAdsShowClick(String id) { }
                        @Override public void onUnityAdsShowComplete(String id, UnityAds.UnityAdsShowCompletionState state) {
                            adInProgress = false;
                            boolean completed = state == UnityAds.UnityAdsShowCompletionState.COMPLETED;
                            call.resolve(adResult(false, completed, state.name()));
                        }
                    }));
            }

            @Override
            public void onUnityAdsFailedToLoad(String placementId, UnityAds.UnityAdsLoadError error, String message) {
                adInProgress = false;
                call.resolve(adResult(false, false, error + ": " + message));
            }
        });
    }

    @PluginMethod
    public void showBanner(PluginCall call) {
        if (!initialized) {
            call.reject("Unity Ads is not initialized.");
            return;
        }
        Activity activity = getActivity();
        if (activity == null) {
            call.reject("Android activity is unavailable.");
            return;
        }
        activity.runOnUiThread(() -> {
            try {
                if (bannerView != null) {
                    call.resolve();
                    return;
                }
                View webView = getBridge().getWebView();
                ViewParentHolder holder = findBannerContainer(webView, activity);
                bannerContainer = holder.container;
                webViewParent = holder.parent;
                originalWebViewParams = holder.originalParams;

                int bannerHeight = dp(50);
                ViewGroup.LayoutParams params = webView.getLayoutParams();
                FrameLayout.LayoutParams webParams;
                if (params instanceof FrameLayout.LayoutParams) {
                    webParams = new FrameLayout.LayoutParams((FrameLayout.LayoutParams) params);
                } else {
                    webParams = new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT);
                }
                webParams.bottomMargin = bannerHeight;
                webView.setLayoutParams(webParams);

                bannerView = new BannerView(activity, BANNER_ID, new UnityBannerSize(320, 50));
                bannerView.setBackgroundColor(Color.TRANSPARENT);
                bannerView.setListener(new BannerView.IListener() {
                    @Override public void onBannerLoaded(BannerView view) { }
                    @Override public void onBannerShown(BannerView view) { }
                    @Override public void onBannerClick(BannerView view) { }
                    @Override public void onBannerLeftApplication(BannerView view) { }
                    @Override public void onBannerFailedToLoad(BannerView view, BannerErrorInfo errorInfo) {
                        activity.runOnUiThread(() -> removeBanner());
                    }
                });
                FrameLayout.LayoutParams bannerParams = new FrameLayout.LayoutParams(
                    dp(320), bannerHeight, Gravity.BOTTOM | Gravity.CENTER_HORIZONTAL);
                bannerContainer.addView(bannerView, bannerParams);
                bannerView.load();
                call.resolve();
            } catch (Exception error) {
                removeBanner();
                call.reject("Could not display Unity banner: " + error.getMessage());
            }
        });
    }

    private static class ViewParentHolder {
        final FrameLayout container;
        final ViewGroup parent;
        final ViewGroup.LayoutParams originalParams;
        ViewParentHolder(FrameLayout container, ViewGroup parent, ViewGroup.LayoutParams params) {
            this.container = container;
            this.parent = parent;
            this.originalParams = params;
        }
    }

    private ViewParentHolder findBannerContainer(View webView, Activity activity) {
        android.view.ViewParent parent = webView.getParent();
        if (parent instanceof FrameLayout) {
            return new ViewParentHolder((FrameLayout) parent, (ViewGroup) parent, webView.getLayoutParams());
        }
        FrameLayout content = activity.findViewById(android.R.id.content);
        return new ViewParentHolder(content, content, webView.getLayoutParams());
    }

    @PluginMethod
    public void hideBanner(PluginCall call) {
        Activity activity = getActivity();
        if (activity == null) {
            call.resolve();
            return;
        }
        activity.runOnUiThread(() -> {
            removeBanner();
            call.resolve();
        });
    }

    private void removeBanner() {
        if (bannerView != null) {
            ViewGroup parent = (ViewGroup) bannerView.getParent();
            if (parent != null) parent.removeView(bannerView);
            bannerView.destroy();
            bannerView = null;
        }
        if (webViewParent != null) {
            View webView = getBridge().getWebView();
            if (originalWebViewParams != null) webView.setLayoutParams(originalWebViewParams);
            webViewParent = null;
            originalWebViewParams = null;
        }
        bannerContainer = null;
    }

    private int dp(int value) {
        float density = getContext().getResources().getDisplayMetrics().density;
        return Math.round(value * density);
    }

    private JSObject adResult(boolean shown, boolean completed, String reason) {
        JSObject result = new JSObject();
        result.put("shown", shown);
        result.put("completed", completed);
        result.put("reason", reason);
        return result;
    }

    @Override
    protected void handleOnDestroy() {
        removeBanner();
        super.handleOnDestroy();
    }
}
