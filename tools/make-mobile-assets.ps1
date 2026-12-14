Add-Type -AssemblyName System.Drawing

$root = 'C:\Users\L4 ACCOUNT\OneDrive\Desktop\ANLM'
$mark = [System.Drawing.Image]::FromFile("$root\frontend\public\brand\anlm-mark.png")
$logo = [System.Drawing.Image]::FromFile("$root\frontend\public\brand\anlm-logo.png")
$res = "$root\mobile\android\app\src\main\res"
$deep = [System.Drawing.Color]::FromArgb(74, 15, 19)
$maroon = [System.Drawing.Color]::FromArgb(124, 18, 20)
$gold = [System.Drawing.Color]::FromArgb(120, 214, 168, 79)
$canvas = [System.Drawing.Color]::FromArgb(247, 244, 243)

function New-Icon([int]$size, [bool]$round) {
  $bmp = New-Object System.Drawing.Bitmap $size, $size
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
  $rect = New-Object System.Drawing.Rectangle 0, 0, $size, $size
  $gradient = New-Object System.Drawing.Drawing2D.LinearGradientBrush($rect, $deep, $maroon, 50)
  if ($round) {
    $path = New-Object System.Drawing.Drawing2D.GraphicsPath
    $path.AddEllipse(0, 0, $size, $size)
    $g.FillPath($gradient, $path)
    $path.Dispose()
  } else {
    $g.FillRectangle($gradient, $rect)
  }
  $gradient.Dispose()

  $ringD = [int]($size * 0.80)
  $ringX = [int](($size - $ringD) / 2)
  $pen = New-Object System.Drawing.Pen $gold, ([float][Math]::Max(1, $size * 0.012))
  $g.DrawEllipse($pen, $ringX, $ringX, $ringD, $ringD)
  $pen.Dispose()

  $whiteD = [int]($size * 0.68)
  $whiteX = [int](($size - $whiteD) / 2)
  $g.FillEllipse([System.Drawing.Brushes]::White, $whiteX, $whiteX, $whiteD, $whiteD)

  $markD = [int]($size * 0.52)
  $markX = [int](($size - $markD) / 2)
  $g.DrawImage($mark, $markX, $markX, $markD, $markD)

  $g.Dispose()
  return $bmp
}

function New-Foreground([int]$size) {
  $bmp = New-Object System.Drawing.Bitmap $size, $size
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $g.Clear([System.Drawing.Color]::Transparent)
  $markD = [int]($size * 0.60)
  $markX = [int](($size - $markD) / 2)
  $g.DrawImage($mark, $markX, $markX, $markD, $markD)
  $g.Dispose()
  return $bmp
}

$densities = @{ 'mdpi' = 1; 'hdpi' = 1.5; 'xhdpi' = 2; 'xxhdpi' = 3; 'xxxhdpi' = 4 }
foreach ($entry in $densities.GetEnumerator()) {
  $dir = "$res\mipmap-$($entry.Key)"
  $legacy = New-Icon ([int](48 * $entry.Value)) $false
  $legacy.Save("$dir\ic_launcher.png", [System.Drawing.Imaging.ImageFormat]::Png)
  $legacy.Dispose()

  $roundIcon = New-Icon ([int](48 * $entry.Value)) $true
  $roundIcon.Save("$dir\ic_launcher_round.png", [System.Drawing.Imaging.ImageFormat]::Png)
  $roundIcon.Dispose()

  $fg = New-Foreground ([int](108 * $entry.Value))
  $fg.Save("$dir\ic_launcher_foreground.png", [System.Drawing.Imaging.ImageFormat]::Png)
  $fg.Dispose()
}

$splashFiles = Get-ChildItem -Path $res -Recurse -Filter 'splash.png'
foreach ($file in $splashFiles) {
  $current = [System.Drawing.Image]::FromFile($file.FullName)
  $w = $current.Width
  $h = $current.Height
  $current.Dispose()

  $bmp = New-Object System.Drawing.Bitmap $w, $h
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $g.Clear($canvas)

  $logoW = [int]([Math]::Min($w, $h) * 0.62)
  $logoH = [int]($logoW * ($logo.Height / $logo.Width))
  $logoX = [int](($w - $logoW) / 2)
  $logoY = [int](($h - $logoH) / 2 - [Math]::Min($w, $h) * 0.05)
  $g.DrawImage($logo, $logoX, $logoY, $logoW, $logoH)

  $caption = 'Integrated Child Management System'
  $fontSize = [float][Math]::Max(9, [Math]::Min($w, $h) * 0.026)
  $font = New-Object System.Drawing.Font 'Segoe UI', $fontSize, ([System.Drawing.FontStyle]::Regular)
  $brush = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(119, 102, 106))
  $format = New-Object System.Drawing.StringFormat
  $format.Alignment = [System.Drawing.StringAlignment]::Center
  $captionY = $logoY + $logoH + [int]([Math]::Min($w, $h) * 0.04)
  $g.DrawString($caption, $font, $brush, (New-Object System.Drawing.RectangleF 0, $captionY, $w, ($fontSize * 2)), $format)
  $font.Dispose()
  $brush.Dispose()

  $g.Dispose()
  $bmp.Save($file.FullName, [System.Drawing.Imaging.ImageFormat]::Png)
  $bmp.Dispose()
}

$mark.Dispose()
$logo.Dispose()
Write-Output 'Android icons and splash screens generated.'
