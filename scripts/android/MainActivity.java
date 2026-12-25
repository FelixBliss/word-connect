package com.blissinnovation.wordconnect;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(UnityAdsBridgePlugin.class);
        super.onCreate(savedInstanceState);
    }
}
