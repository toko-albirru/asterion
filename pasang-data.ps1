# Jalankan dari folder asterion-main: mengunduh data resmi demo Google ke public\demo
$ErrorActionPreference = "Stop"; $ProgressPreference = "SilentlyContinue"
$base = "https://storage.googleapis.com/healthai-us/embeddinggemma-biomed"
New-Item -ItemType Directory -Force public\demo\pedoman\data | Out-Null
Invoke-WebRequest "$base/clinical-guideline-search/data.zip" -OutFile pedoman.zip
Expand-Archive pedoman.zip public\demo\pedoman\data -Force
Invoke-WebRequest "$base/similar-case-search/data.zip" -OutFile kasus.zip
Expand-Archive kasus.zip public\demo\kasus -Force
Remove-Item pedoman.zip, kasus.zip
$f = Get-ChildItem public\demo -Recurse -File
"Jumlah file: $($f.Count)"
"Total MB: {0:N0}" -f (($f | Measure-Object Length -Sum).Sum / 1MB)
"File di atas 25 MB: $(($f | Where-Object Length -gt 25MB).Count)"
