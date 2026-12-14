param(
  [Parameter(Mandatory)][string]$Directory,
  [ValidateSet('4x3', '1x1', 'native')][string]$AspectRatio = '4x3'
)

$ErrorActionPreference = 'Stop'
$svgNamespace = 'http://www.w3.org/2000/svg'
$xlinkNamespace = 'http://www.w3.org/1999/xlink'
$xmlNamespaces = 'http://www.w3.org/2000/xmlns/'
$viewBox = if ($AspectRatio -eq '1x1') { '0 0 512 512' } else { '0 0 640 480' }
$allowedTags = 'svg', 'g', 'defs', 'path', 'rect', 'circle', 'ellipse', 'polygon', 'clipPath', 'use', 'marker', 'linearGradient', 'radialGradient', 'stop'
$allowedAttributes = 'viewBox', 'id', 'd', 'points', 'transform', 'width', 'height', 'x', 'y', 'cx', 'cy', 'r', 'rx', 'ry',
  'fill', 'fill-rule', 'fill-opacity', 'stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin', 'stroke-opacity', 'stroke-miterlimit',
  'clip-path', 'marker-mid', 'markerWidth', 'markerHeight', 'gradientTransform', 'gradientUnits', 'offset', 'stop-color', 'href',
  'x1', 'x2', 'y1', 'y2', 'clip-rule', 'clipPathUnits', 'opacity', 'overflow', 'paint-order', 'color', 'stop-opacity',
  'aria-label', 'stroke-dashoffset', 'shape-rendering', 'image-rendering', 'text-rendering', 'font-family', 'font-size',
  'font-weight', 'letter-spacing', 'word-spacing'
$idPattern = '[A-Za-z_][A-Za-z0-9_-]*'
$settings = [System.Xml.XmlReaderSettings]::new()
$settings.DtdProcessing = [System.Xml.DtdProcessing]::Prohibit
$settings.XmlResolver = $null
$settings.MaxCharactersInDocument = 512 * 1024

function Assert-StaticFlag([string]$Markup) {
  $textReader = [System.IO.StringReader]::new($Markup)
  $reader = [System.Xml.XmlReader]::Create($textReader, $settings)
  try {
    $document = [System.Xml.XmlDocument]::new()
    $document.XmlResolver = $null
    $document.Load($reader)
  } finally {
    $reader.Dispose()
    $textReader.Dispose()
  }

  $root = $document.DocumentElement
  if ($root.LocalName -cne 'svg' -or $root.NamespaceURI -cne $svgNamespace) { throw 'Use an SVG root.' }
  $bounds = $root.GetAttribute('viewBox')
  if ($AspectRatio -eq 'native') {
    $number = '-?(?:[0-9]+(?:\.[0-9]+)?|\.[0-9]+)'
    if ($bounds -cnotmatch "^($number) ($number) ($number) ($number)$" -or
      [double]$Matches[3] -le 0 -or [double]$Matches[4] -le 0) {
      throw 'Native variants require a positive viewBox.'
    }
    $viewWidth = [decimal]$Matches[3]
    $viewHeight = [decimal]$Matches[4]
    if ($root.HasAttribute('width') -or $root.HasAttribute('height')) {
      $width = $root.GetAttribute('width')
      $height = $root.GetAttribute('height')
      if ($width -cnotmatch "^$number$" -or $height -cnotmatch "^$number$" -or
        [decimal]$width -le 0 -or [decimal]$height -le 0 -or
        [decimal]$width * $viewHeight -ne [decimal]$height * $viewWidth) {
        throw 'Intrinsic dimensions must preserve the native viewBox ratio.'
      }
    }
  } elseif ($bounds -cne $viewBox) {
    throw "Use viewBox=`"$viewBox`"."
  }
  if ($document.SelectNodes('//processing-instruction() | //text() | //comment()').Count -gt 0) {
    throw 'Use static SVG shapes without text, comments, or processing instructions.'
  }

  $ids = [System.Collections.Generic.HashSet[string]]::new([System.StringComparer]::Ordinal)
  $references = [System.Collections.Generic.List[string]]::new()
  foreach ($element in $document.SelectNodes('//*')) {
    if ($element.NamespaceURI -cne $svgNamespace -or $element.LocalName -cnotin $allowedTags -or
      ($element.LocalName -ceq 'svg' -and $element -ne $root)) {
      throw "Unsupported SVG element $($element.Name)."
    }
    foreach ($attribute in $element.Attributes) {
      $name = $attribute.LocalName
      $value = $attribute.Value
      $namespace = $attribute.NamespaceURI
      if ($namespace -ceq $xmlNamespaces) {
        if ($element -eq $root -and (($attribute.Name -ceq 'xmlns' -and $value -ceq $svgNamespace) -or
          ($attribute.Name -ceq 'xmlns:xlink' -and $value -ceq $xlinkNamespace))) { continue }
        throw "Unsupported SVG namespace $($attribute.Name)."
      }
      if ($name -cnotin $allowedAttributes -or ($namespace -ne '' -and ($name -cne 'href' -or $namespace -cne $xlinkNamespace))) {
        throw "Unsupported SVG attribute $($attribute.Name)."
      }
      if ($name -ceq 'id') {
        if ($value -cnotmatch "^$idPattern$" -or !$ids.Add($value)) { throw 'An SVG ID is invalid or duplicated.' }
      } elseif ($name -ceq 'href') {
        if ($element.LocalName -cnotin @('use', 'linearGradient', 'radialGradient') -or $value -cnotmatch "^#($idPattern)$") {
          throw 'SVG references must point to local fragments.'
        }
        $references.Add($Matches[1])
      } elseif ($name -cin @('fill', 'stroke', 'color', 'stop-color', 'clip-path', 'marker-mid')) {
        if ($value -cmatch "^url\(#($idPattern)\)$") { $references.Add($Matches[1]) }
        elseif ($value -cnotmatch '^(?:#[0-9a-fA-F]{3,8}|[a-zA-Z]+)$') { throw 'Unsupported SVG paint or reference.' }
      } elseif ($value -notmatch '^[\w\s,().%+\-]+$') {
        throw "Unsupported SVG geometry in $name."
      }
    }
  }
  foreach ($target in $references) {
    if (!$ids.Contains($target)) { throw "Missing local SVG fragment $target." }
  }
}

$head = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="' + $viewBox + '">'
Assert-StaticFlag ($head + '<path id="mark" d="M0 0h640v480H0z"/><use href="#mark"/></svg>')
$rejections = @(
  '<!DOCTYPE svg [<!ENTITY example "flag">]>' + $head + '<path d="M0 0"/>&example;</svg>'
  '<?xml-stylesheet href="https://example.invalid/style"?>' + $head + '</svg>'
  $head + '<script/></svg>'
  $head + '<path d="M0 0" onload="run()"/></svg>'
  $head + '<foreignObject/></svg>'
  $head + '<animate attributeName="fill"/></svg>'
  $head + '<use href="https://example.invalid/flag.svg#piece"/></svg>'
  $head + '<path d="M0 0" fill="url(//example.invalid/pattern)"/></svg>'
  $head + '<path d="M0 0" style="fill:red"/></svg>'
  $head + '<use href="#missing"/></svg>'
)
foreach ($sample in $rejections) {
  $accepted = $true
  try { Assert-StaticFlag $sample } catch { $accepted = $false }
  if ($accepted) { throw 'SVG rejection self-test failed.' }
}

$files = @(Get-ChildItem -LiteralPath $Directory -File -Filter '*.svg')
if ($files.Count -eq 0) { throw 'No SVG flags found.' }
foreach ($file in $files) {
  try { Assert-StaticFlag ([System.IO.File]::ReadAllText($file.FullName)) }
  catch { throw "$($file.Name) failed validation. $($_.Exception.Message)" }
}
Write-Output "Passed static SVG validation for $($files.Count) flag files and $($rejections.Count) rejection examples."
