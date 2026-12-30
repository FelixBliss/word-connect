package com.blissinnovation.wordconnect;

import android.app.Activity;
import android.content.pm.ApplicationInfo;
import android.graphics.Color;
import android.os.Handler;
import android.os.Looper;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.FrameLayout;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.PluginMethod;
import com.unity3d.ads.InitializationConfiguration;
import com.unity3d.ads.InitializationListener;
import com.unity3d.ads.InterstitialAd;
import com.unity3d.ads.InterstitialShowListener;
import com.unity3d.ads.LoadConfiguration;
import com.unity3d.ads.LoadListener;
import com.unity3d.ads.RewardedAd;
import com.unity3d.ads.RewardedShowListener;
import com.unity3d.ads.ShowConfiguration;
import com.unity3d.ads.ShowFinishState;
import com.unity3d.ads.UnityAdsError;
import com.unity3d.ads.UnityAds;
import com.unity3d.services.banners.BannerErrorInfo;
import com.unity3d.services.banners.BannerView;
import com.unity3d.services.banners.UnityBannerSize;

import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.atomic.AtomicBoolean;

@CapacitorPlugin(name = "UnityAdsBridge")
public class UnityAdsBridgePlugin extends Plugin {
    private static final String GAME_ID = "6257390";
    private static final String INTERSTITIAL_ID = "Interstitial_Android";
    private static final String REWARDED_ID = "Rewarded_Android";
    private static final String BANNER_ID = "Banner_android";

    private final Handler mainHandler = new Handler(Looper.getMainLooper());
    private Runnable initializationTimeout;
    private boolean initialized = false;
    private boolean initializing = false;
    private boolean adInProgress = false;
    private final List<PluginCall> initializationCalls = new ArrayList<>();
    private BannerView bannerView;
    private FrameLayout bannerContainer;
    private ViewGroup webViewParent;
    private ViewGroup.LayoutParams originalWebViewParams;
    private View bannerWebView;
    private int webViewIndex = -1;

    @PluginMethod
    public void initialize(PluginCall call) {
        if (initialized || UnityAds.isInitialized()) {
            initialized = true;
            call.resolve();
            return;
        }

        call.setKeepAlive(true);
        synchronized (initializationCalls) {
            initializationCalls.add(call);
            if (initializing) return;
            initializing = true;
        }

        initializationTimeout = () -> {
            synchronized (initializationCalls) {
                if (!initializing) return;
                initializing = false;
                initialized = false;
                rejectInitializationCalls("Unity Ads initialization timed out.");
            }
        };
        mainHandler.postDelayed(initializationTimeout, 15_000);

        boolean testMode = (getContext().getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0;
        InitializationConfiguration configuration =
            new InitializationConfiguration.Builder(GAME_ID)
                .withTestMode(testMode)
                .build();

        UnityAds.initialize(configuration, new InitializationListener() {
            @Override
            public void onInitializationComplete(UnityAdsError error) {
                synchronized (initializationCalls) {
                    if (initializationTimeout != null) {
                        mainHandler.removeCallbacks(initializationTimeout);
                        initializationTimeout = null;
                    }
                    if (!initializing) return;
                    initialized = error == null;
                    initializing = false;
                    if (initialized) resolveInitializationCalls();
                    else rejectInitializationCalls(error != null ? error.getMessage() : "Unity Ads initialization failed");
                }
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
        if (!initialized && !UnityAds.isInitialized()) {
            call.resolve(adResult(false, false, "not-initialized"));
            return;
        }
        if (adInProgress) {
            call.resolve(adResult(false, false, "another-ad-is-showing"));
            return;
        }

        adInProgress = true;
        call.setKeepAlive(true);
        final AtomicBoolean finished = new AtomicBoolean(false);
        final Runnable timeout = () -> finishAdCall(call, finished, null, adResult(false, false, "interstitial-timeout"));
        mainHandler.postDelayed(timeout, 30_000);
        LoadConfiguration configuration = new LoadConfiguration.Builder(INTERSTITIAL_ID).build();
        InterstitialAd.load(configuration, new LoadListener<InterstitialAd>() {
            @Override
            public void onAdLoaded(InterstitialAd ad, UnityAdsError error) {
                if (finished.get()) return;
                if (error != null || ad == null) {
                    finishAdCall(call, finished, timeout, adResult(false, false, error != null ? error.getMessage() : "interstitial-load-failed"));
                    return;
                }
                Activity activity = getActivity();
                if (activity == null) {
                    finishAdCall(call, finished, timeout, adResult(false, false, "activity-unavailable"));
                    return;
                }
                activity.runOnUiThread(() -> {
                    if (finished.get()) return;
                    try {
                        ad.show(activity, new ShowConfiguration.Builder().build(), new InterstitialShowListener() {
                            @Override public void onStarted(InterstitialAd shownAd) { }
                            @Override public void onClicked(InterstitialAd shownAd) { }
                            @Override public void onCompleted(InterstitialAd shownAd, ShowFinishState state) {
                                finishAdCall(call, finished, timeout, adResult(true, false, state.name()));
                            }
                            @Override public void onFailed(InterstitialAd shownAd, UnityAdsError showError) {
                                finishAdCall(call, finished, timeout, adResult(false, false, showError != null ? showError.getMessage() : "interstitial-show-failed"));
                            }
                        });
                    } catch (Exception failure) {
                        finishAdCall(call, finished, timeout, adResult(false, false, "interstitial-show-exception"));
                    }
                });
            }
        });
    }

    @PluginMethod
    public void showRewarded(PluginCall call) {
        if (!initialized && !UnityAds.isInitialized()) {
            call.resolve(adResult(false, false, "not-initialized"));
            return;
        }
        if (adInProgress) {
            call.resolve(adResult(false, false, "another-ad-is-showing"));
            return;
        }

        adInProgress = true;
        call.setKeepAlive(true);
        final AtomicBoolean finished = new AtomicBoolean(false);
        final Runnable timeout = () -> finishAdCall(call, finished, null, adResult(false, false, "rewarded-timeout"));
        mainHandler.postDelayed(timeout, 60_000);
        LoadConfiguration configuration = new LoadConfiguration.Builder(REWARDED_ID).build();
        RewardedAd.load(configuration, new LoadListener<RewardedAd>() {
            @Override
            public void onAdLoaded(RewardedAd ad, UnityAdsError error) {
                if (finished.get()) return;
                if (error != null || ad == null) {
                    finishAdCall(call, finished, timeout, adResult(false, false, error != null ? error.getMessage() : "rewarded-load-failed"));
                    return;
                }
                Activity activity = getActivity();
                if (activity == null) {
                    finishAdCall(call, finished, timeout, adResult(false, false, "activity-unavailable"));
                    return;
                }
                final AtomicBoolean rewardEarned = new AtomicBoolean(false);
                activity.runOnUiThread(() -> {
                    if (finished.get()) return;
                    try {
                        ad.show(activity, new ShowConfiguration.Builder().build(), new RewardedShowListener() {
                            @Override public void onStarted(RewardedAd shownAd) { }
                            @Override public void onClicked(RewardedAd shownAd) { }
                            @Override public void onRewarded(RewardedAd shownAd) { rewardEarned.set(true); }
                            @Override public void onCompleted(RewardedAd shownAd, ShowFinishState state) {
                                finishAdCall(call, finished, timeout, adResult(true, rewardEarned.get(), state.name()));
                            }
                            @Override public void onFailed(RewardedAd shownAd, UnityAdsError showError) {
                                finishAdCall(call, finished, timeout, adResult(false, false, showError != null ? showError.getMessage() : "rewarded-show-failed"));
                            }
                        });
                    } catch (Exception failure) {
                        finishAdCall(call, finished, timeout, adResult(false, false, "rewarded-show-exception"));
                    }
                });
            }
        });
    }

    private void finishAdCall(PluginCall call, AtomicBoolean finished, Runnable timeout, JSObject result) {
        if (!finished.compareAndSet(false, true)) return;
        if (timeout != null) mainHandler.removeCallbacks(timeout);
        adInProgress = false;
        call.resolve(result);
    }

    @PluginMethod
    public void showBanner(PluginCall call) {
        if (!initialized) {
            call.reject("Unity Ads is not initialized.");
            return;
        }
        Activity activity = getActivity();
        if (activity == null || activity.isFinishing() || activity.isDestroyed()) {
            call.reject("Android activity is unavailable.");
            return;
        }
        activity.runOnUiThread(() -> {
            try {
                if (activity.isFinishing() || activity.isDestroyed()) {
                    call.reject("Android activity is no longer active.");
                    return;
                }
                if (bannerView != null) {
                    call.resolve();
                    return;
                }
                View webView = getBridge().getWebView();
                android.view.ViewParent rawParent = webView.getParent();
                if (!(rawParent instanceof ViewGroup)) {
                    throw new IllegalStateException("The Capacitor WebView has no compatible parent container.");
                }
                webViewParent = (ViewGroup) rawParent;
                webViewIndex = webViewParent.indexOfChild(webView);
                originalWebViewParams = webView.getLayoutParams();
                bannerWebView = webView;

                // Wrap the WebView in a FrameLayout so banner placement works even
                // when Capacitor's host parent is not itself a FrameLayout.
                int bannerHeight = dp(50);
                FrameLayout wrapper = new FrameLayout(activity);
                webViewParent.removeView(webView);
                webViewParent.addView(wrapper, webViewIndex, originalWebViewParams);
                bannerContainer = wrapper;
                FrameLayout.LayoutParams webParams = new FrameLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT);
                webParams.bottomMargin = bannerHeight;
                wrapper.addView(webView, webParams);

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
            android.view.ViewParent parent = bannerView.getParent();
            if (parent instanceof ViewGroup) ((ViewGroup) parent).removeView(bannerView);
            try { bannerView.destroy(); } catch (Exception ignored) { }
            bannerView = null;
        }
        try {
            if (bannerWebView != null) {
                android.view.ViewParent currentParent = bannerWebView.getParent();
                if (currentParent instanceof ViewGroup) ((ViewGroup) currentParent).removeView(bannerWebView);
                if (webViewParent != null && originalWebViewParams != null) {
                    if (bannerContainer != null && bannerContainer.getParent() == webViewParent) {
                        webViewParent.removeView(bannerContainer);
                    }
                    int restoreIndex = Math.max(0, Math.min(webViewIndex, webViewParent.getChildCount()));
                    webViewParent.addView(bannerWebView, restoreIndex, originalWebViewParams);
                }
            }
        } catch (Exception ignored) {
            // Activity/bridge teardown may already have detached the WebView.
        }
        bannerWebView = null;
        webViewParent = null;
        originalWebViewParams = null;
        webViewIndex = -1;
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
