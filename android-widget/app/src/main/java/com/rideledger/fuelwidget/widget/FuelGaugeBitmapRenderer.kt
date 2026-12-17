package com.rideledger.fuelwidget.widget

import android.graphics.Bitmap
import android.graphics.BlurMaskFilter
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.LinearGradient
import android.graphics.Paint
import android.graphics.Path
import android.graphics.RectF
import android.graphics.Shader
import android.graphics.Typeface
import com.rideledger.fuelwidget.data.FuelGaugeData
import com.rideledger.fuelwidget.data.formatNumber
import kotlin.math.cos
import kotlin.math.sin

object FuelGaugeBitmapRenderer {

    private fun tierColor(fuelTier: String): Int = when (fuelTier) {
        "empty", "no_refill" -> Color.parseColor("#EF4444")
        "reserve" -> Color.parseColor("#F59E0B")
        "moderate" -> Color.parseColor("#0EA5E9")
        "full" -> Color.parseColor("#10B981")
        else -> Color.parseColor("#14B8A6")
    }

    private fun tierAmbientColor(fuelTier: String): Int = when (fuelTier) {
        "empty", "no_refill" -> Color.argb(26, 239, 68, 68)
        "reserve" -> Color.argb(26, 245, 158, 11)
        "moderate" -> Color.argb(22, 14, 165, 233)
        "full" -> Color.argb(22, 16, 185, 129)
        else -> Color.argb(22, 20, 184, 166)
    }

    fun renderAmbientGlow(fuelTier: String): Bitmap {
        val width = 4
        val height = 190
        val bitmap = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888)
        val canvas = Canvas(bitmap)
        val ambientPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            shader = LinearGradient(
                0f, 0f, 0f, height.toFloat(),
                intArrayOf(
                    tierAmbientColor(fuelTier),
                    Color.argb(12, 30, 41, 59),
                    Color.TRANSPARENT
                ),
                floatArrayOf(0f, 0.55f, 1f),
                Shader.TileMode.CLAMP
            )
        }
        canvas.drawRect(0f, 0f, width.toFloat(), height.toFloat(), ambientPaint)
        return bitmap
    }

    fun render(data: FuelGaugeData): Bitmap {
        val width = 520
        val height = 340
        val bitmap = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888)
        val canvas = Canvas(bitmap)

        val cx = width / 2f
        val cy = 200f
        val radius = 144f
        val arcRect = RectF(cx - radius, cy - radius, cx + radius, cy + radius)

        // 1. Subtle Outer Bezel Ring
        val outerRadius = radius + 22f
        val outerRect = RectF(cx - outerRadius, cy - outerRadius, cx + outerRadius, cy + outerRadius)
        val bezelPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            style = Paint.Style.STROKE
            strokeWidth = 2.5f
            color = Color.parseColor("#334155")
        }
        canvas.drawArc(outerRect, 180f, 180f, false, bezelPaint)

        // 2. Radial Tick Marks (E, 1/4, 1/2, 3/4, F + minor ticks)
        val tickPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            style = Paint.Style.STROKE
            strokeCap = Paint.Cap.ROUND
        }
        for (i in 0..8) {
            val pct = i * 12.5
            val isMajor = i % 2 == 0
            val angleRad = Math.toRadians(180.0 + (pct / 100.0) * 180.0)
            val innerR = radius + (if (isMajor) 5f else 9f)
            val outerR = radius + 19f
            tickPaint.strokeWidth = if (isMajor) 3.5f else 2f
            tickPaint.color = if (isMajor) Color.parseColor("#94A3B8") else Color.parseColor("#475569")
            canvas.drawLine(
                (cx + innerR * cos(angleRad)).toFloat(),
                (cy + innerR * sin(angleRad)).toFloat(),
                (cx + outerR * cos(angleRad)).toFloat(),
                (cy + outerR * sin(angleRad)).toFloat(),
                tickPaint
            )
        }

        // 3. Background Track Arc
        val trackPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            style = Paint.Style.STROKE
            strokeWidth = 20f
            strokeCap = Paint.Cap.ROUND
            color = Color.parseColor("#262D3D")
        }
        canvas.drawArc(arcRect, 180f, 180f, false, trackPaint)

        // 4. Reserve Zone Highlight on Left (E side, matching web Digital Meter)
        val reserveRatio = (data.reserveDistance.toFloat() / data.fullTankDistance.coerceAtLeast(1L)).coerceIn(0f, 1f)
        val reserveSweep = reserveRatio * 180f
        if (reserveSweep > 0f) {
            val reservePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                style = Paint.Style.STROKE
                strokeWidth = 20f
                strokeCap = Paint.Cap.ROUND
                color = Color.parseColor("#40F59E0B")
            }
            canvas.drawArc(arcRect, 180f, reserveSweep, false, reservePaint)
        }

        // 4. Active Fuel Arc
        val fuelSweep = (data.fuelPercent / 100f) * 180f
        if (fuelSweep > 0f) {
            val activePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                style = Paint.Style.STROKE
                strokeWidth = 20f
                strokeCap = Paint.Cap.ROUND
            }
            when (data.status) {
                "empty", "no_refill" -> activePaint.color = Color.parseColor("#EF4444")
                "reserve" -> activePaint.color = Color.parseColor("#F59E0B")
                else -> {
                    activePaint.shader = LinearGradient(
                        cx - radius, cy, cx + radius, cy,
                        intArrayOf(
                            Color.parseColor("#EF4444"),
                            Color.parseColor("#F59E0B"),
                            Color.parseColor("#0EA5E9"),
                            Color.parseColor("#14B8A6"),
                            Color.parseColor("#10B981")
                        ),
                        floatArrayOf(0f, 0.25f, 0.50f, 0.75f, 1f),
                        Shader.TileMode.CLAMP
                    )
                }
            }
            canvas.drawArc(arcRect, 180f, fuelSweep, false, activePaint)
        }

        // 5. Sleek Slender White Lance Needle & Metallic Center Hub
        val needleRad = Math.toRadians(180.0 + (data.fuelPercent / 100.0) * 180.0)
        val tipR = radius - 20f
        val tipX = (cx + tipR * cos(needleRad)).toFloat()
        val tipY = (cy + tipR * sin(needleRad)).toFloat()
        val perpX = (-sin(needleRad)).toFloat()
        val perpY = cos(needleRad).toFloat()
        val halfBase = 4.2f

        val needlePath = Path().apply {
            moveTo(cx + halfBase * perpX, cy + halfBase * perpY)
            lineTo(tipX, tipY)
            lineTo(cx - halfBase * perpX, cy - halfBase * perpY)
            close()
        }

        val needleGlowPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            style = Paint.Style.FILL
            color = Color.argb(115, 255, 255, 255)
            maskFilter = BlurMaskFilter(8f, BlurMaskFilter.Blur.NORMAL)
        }
        canvas.drawPath(needlePath, needleGlowPaint)

        val needlePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            style = Paint.Style.FILL
            color = Color.parseColor("#F8FAFC")
        }
        canvas.drawPath(needlePath, needlePaint)

        val hubOuter = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            style = Paint.Style.FILL
            color = Color.parseColor("#262D3D")
        }
        val hubBorder = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            style = Paint.Style.STROKE
            strokeWidth = 3f
            color = Color.parseColor("#475569")
        }
        val hubInner = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            style = Paint.Style.FILL
            color = Color.parseColor("#F8FAFC")
        }
        canvas.drawCircle(cx, cy, 13f, hubOuter)
        canvas.drawCircle(cx, cy, 13f, hubBorder)
        canvas.drawCircle(cx, cy, 6f, hubInner)

        // 6. E / 1/2 / F Labels
        val labelPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            textAlign = Paint.Align.CENTER
            typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
            textSize = 22f
        }
        labelPaint.color = Color.parseColor("#EF4444")
        canvas.drawText("E", cx - radius - 8f, cy + 34f, labelPaint)

        labelPaint.color = Color.parseColor("#94A3B8")
        labelPaint.textSize = 19f
        canvas.drawText("1/2", cx, cy - radius - 28f, labelPaint)

        labelPaint.color = Color.parseColor("#14B8A6")
        labelPaint.textSize = 22f
        canvas.drawText("F", cx + radius + 8f, cy + 34f, labelPaint)

        // 7. Center Digital Percentage, Remaining Distance & Vehicle Name
        val pctPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            textAlign = Paint.Align.CENTER
            typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
            textSize = 52f
            color = tierColor(data.fuelTier)
        }
        canvas.drawText("${data.fuelPercent}%", cx, cy + 54f, pctPaint)

        val remPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            textAlign = Paint.Align.CENTER
            textSize = 22f
            color = Color.parseColor("#94A3B8")
        }
        canvas.drawText("${formatNumber(data.kmRemaining)} ${data.unit} remaining", cx, cy + 84f, remPaint)

        if (data.vehicleName.isNotBlank()) {
            val vehiclePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                textAlign = Paint.Align.CENTER
                typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
                textSize = 21f
                color = Color.parseColor("#CBD5E1")
            }
            canvas.drawText(data.vehicleName, cx, cy + 116f, vehiclePaint)
        }

        return bitmap
    }

    fun renderLedBar(data: FuelGaugeData): Bitmap {
        val width = 640
        val height = 28
        val bitmap = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888)
        val canvas = Canvas(bitmap)

        val segments = 10
        val gap = 10f
        val segWidth = (width - gap * (segments - 1)) / segments
        val radius = 7f

        val reserveRatio = (data.reserveDistance.toFloat() / data.fullTankDistance.coerceAtLeast(1L)).coerceIn(0f, 1f)
        val reserveSegments = (reserveRatio * segments).toInt().coerceAtLeast(2)

        val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            style = Paint.Style.FILL
        }

        for (idx in 0 until segments) {
            val threshold = (idx + 1) * 10
            val isLit = data.fuelPercent >= threshold - 5 && data.fuelPercent > 0
            val isReserveSeg = (idx + 1) <= reserveSegments

            paint.color = when {
                data.status == "empty" || data.status == "no_refill" -> Color.argb(90, 239, 68, 68)
                isLit && isReserveSeg -> Color.parseColor("#F59E0B")
                isLit -> Color.parseColor("#14B8A6")
                else -> Color.parseColor("#262D3D")
            }

            val left = idx * (segWidth + gap)
            val rect = RectF(left, 0f, left + segWidth, height.toFloat())
            canvas.drawRoundRect(rect, radius, radius, paint)
        }

        return bitmap
    }
}
