package com.bidexbank.app

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

private val Ink = Color(0xFF000000)
private val Paper = Color(0xFFFFFFFF)
private val Muted = Color(0xFF777777)
private val Rule = Color(0xFFE8E8E8)

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent {
            MaterialTheme {
                Surface(
                    modifier = Modifier.fillMaxSize(),
                    color = Paper
                ) {
                    BidexHome()
                }
            }
        }
    }
}

@Composable
private fun BidexHome() {
    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(Paper)
            .padding(horizontal = 24.dp, vertical = 28.dp)
    ) {
        Text(
            text = "BIDEX BANK",
            color = Ink,
            fontSize = 13.sp,
            fontWeight = FontWeight.Bold,
            letterSpacing = 2.sp
        )
        Spacer(Modifier.height(42.dp))
        Text("Your money,", color = Ink, fontSize = 34.sp, fontWeight = FontWeight.Light)
        Text("in motion.", color = Ink, fontSize = 34.sp, fontWeight = FontWeight.Light)
        Spacer(Modifier.height(32.dp))
        Text("USD BALANCE", color = Muted, fontSize = 11.sp, letterSpacing = 1.5.sp)
        Spacer(Modifier.height(8.dp))
        Text("$0.00", color = Ink, fontSize = 48.sp, fontWeight = FontWeight.Light)
        Spacer(Modifier.height(8.dp))
        Text("$0.00 locked in fixed deposits", color = Muted, fontSize = 13.sp)
        Spacer(Modifier.height(28.dp))
        androidx.compose.foundation.layout.Box(
            Modifier.fillMaxWidth().height(1.dp).background(Rule)
        )
        Spacer(Modifier.height(24.dp))
        Text("QUICK ACTIONS", color = Muted, fontSize = 11.sp, letterSpacing = 1.5.sp)
        Spacer(Modifier.height(16.dp))
        Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            QuickAction("Deposit", Modifier.weight(1f))
            QuickAction("Transfer", Modifier.weight(1f))
            QuickAction("History", Modifier.weight(1f))
        }
        Spacer(Modifier.height(36.dp))
        Text("Explore", color = Ink, fontSize = 24.sp, fontWeight = FontWeight.Light)
        Spacer(Modifier.height(16.dp))
        FeatureRow("Investments", "Build toward your financial goals")
        FeatureRow("Crypto", "SOL · USDT · USDC · BIDEX")
        FeatureRow("Marketplace", "Services, utilities and more")
        Spacer(Modifier.weight(1f))
        Text(
            "EMPOWERING FINANCE",
            modifier = Modifier.align(Alignment.CenterHorizontally),
            color = Muted,
            fontSize = 10.sp,
            letterSpacing = 2.sp
        )
    }
}

@Composable
private fun QuickAction(label: String, modifier: Modifier = Modifier) {
    Button(
        onClick = { },
        modifier = modifier.height(48.dp),
        shape = RoundedCornerShape(4.dp),
        colors = ButtonDefaults.buttonColors(containerColor = Ink, contentColor = Paper)
    ) {
        Text(label, fontSize = 12.sp)
    }
}

@Composable
private fun FeatureRow(title: String, subtitle: String) {
    Column(Modifier.fillMaxWidth().padding(vertical = 14.dp)) {
        Text(title, color = Ink, fontSize = 17.sp, fontWeight = FontWeight.Medium)
        Spacer(Modifier.height(4.dp))
        Text(subtitle, color = Muted, fontSize = 12.sp)
    }
    androidx.compose.foundation.layout.Box(
        Modifier.fillMaxWidth().height(1.dp).background(Rule)
    )
}
