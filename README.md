# departure-sensehat-pi

Raspberry Pi の Sense HAT に、次の発車までの残り時間を表示します。PC の Web プレビューも実機と同じ時刻計算と 8×8 LED 描画を使います。

## PC でプレビュー

Node.js 18 以降で、プロジェクトのディレクトリから起動します。

```sh
node app.mjs
```

起動後に [ローカルプレビュー](http://127.0.0.1:8766/) を開きます。画面の矢印ボタンかキーボードの `↑` `↓` で、時刻表の並び順に路線を切り替えます。ページには日本時間の発車予定時刻と残り秒数が表示されます。ポートを変更するには `PORT` を指定します。

路線を切り替えると、LED に路線の短い名前が、1秒に15マスの速さで白文字で流れます。英字は Sense HAT の `show_message()` と同じ字形です。`Esc` キーで読み飛ばせます。実機ではジョイスティックを押し込むと読み飛ばせます。

**デモ表示**をオンにすると、LED だけが10分からカウントダウンします。発車予定時刻と残り秒数には選択中の路線の時刻表が引き続き反映されます。オフにしてからオンにするとデモが再スタートします。

読み取り専用の HTTP サーバーが、時刻表をページに埋め込んで配信します。ページとファイルはループバックアドレスから配信され、残り時間はブラウザー内で更新されます。プレビューは Node.js の標準ライブラリで動作します。

## 時刻表の JSON

起動時は `SCHEDULE_FILE` で指定したファイルを優先し、未指定ならリポジトリに同梱の [湘南台の時刻表](local/shonandai.json) を読み込みます。どちらもなければ、プレビューは [架空のサンプル](data/example.json) を使い、その旨を画面と起動ログに表示します。指定した時刻表や配置済みの時刻表は、読み取りエラーや書式エラーがあると起動時に報告されます。時刻表の変更後は再起動してください。端末ごとの時刻表は `local/` に別名で置き、`SCHEDULE_FILE` で指定できます。

```sh
SCHEDULE_FILE=data/example.json node app.mjs
```

`holidays` には祝日と振替休日を日本時間の日付（`YYYY-MM-DD`）で指定します。`routes` の配列順が切り替え順です。各路線に、一意の ASCII の `id`、`name`、`from`、`to`、既定色の `color`（`#RRGGBB`）、`weekday`・`saturday`・`holiday` の配列を持つ `schedule` を指定します。`holiday` は日曜と `holidays` に含まれる日付に適用されます。土曜が祝日の場合も同じです。`source` には公式時刻表の URL を任意で記録できます。

切り替え時に LED に流す名前は任意の `shortName` で指定します。英字の大文字・小文字、空白、`↑` `↓` が使えます。

任意の `overrides` で、日本時間の日付ごとにその運行日の時刻をまとめて差し替えられます。空配列ならその運行日は運休です。時刻は `HH:MM` 形式で入力します。`24:xx` と `25:xx` は日付をまたぐ便に使い、前の運行日のダイヤや上書きが適用されます。時刻は昇順に並べ替え、同一リスト内の重複は先頭の設定を採用します。異なる運行日の便が同じ実時刻に重なる場合は、前の運行日の設定を採用します。

`"09:05"` のように時刻だけを指定した便は路線の既定色で点灯します。`schedule` と `overrides` の時刻配列では、便ごとの色を `color` で指定できます。任意の `service` ラベルは発車予定時刻の横に表示されます。例えば急行を赤みの強いピンク、普通を白で表示するバス路線は次のように指定します。

```json
[
  { "time": "09:05", "color": "#FF3864", "service": "急行" },
  { "time": "09:20", "color": "#FFFFFF", "service": "普通" }
]
```

次の便までの残り時間が30分を超えるときや発車予定がないときは、どの路線でもグライダーが点灯します。路線の既定色で0.25秒ごとに右下から左上へ進みます。26世代（6.5秒）ごとに次のグライダーが現れ、左上で消えかけるグライダーと重なる間も毎フレーム5マスが点灯します。

発車直後は、その便の色で Conway のライフゲームの中型宇宙船（MWSS）が LED の右端から左へ一度通過します。0.125秒ごと（8 Hz）に世代が進み、約3.1秒で左端から抜けたあとは消灯します。発車から5秒で次の便の通常表示に戻ります。路線名のスクロールと Web のデモ表示が優先されます。

## Raspberry Pi 3 Model B

64ビット版 Raspberry Pi OS に Node.js 18 以降、Python 3、公式の `sense-hat` パッケージが必要です。Pi のシステム時計を同期し、実行アカウントから LED のフレームバッファとジョイスティックにアクセスできるようにします。 [Sense HAT の公式セットアップ手順](https://www.raspberrypi.com/documentation/accessories/sense-hat.html)

リポジトリに同梱の湘南台の時刻表で起動できます。別の時刻表を使う場合は `SCHEDULE_FILE` にパスを指定します。

```sh
node app.mjs --pi
```

`--pi` は Raspberry Pi 用の起動オプションです。Node.js が時刻を計算して LED の色を Python に送り、Python が Sense HAT の LED を操作してジョイスティックの入力を Node.js に返します。HTTP リスナーを開くのは PC プレビューモードだけです。ジョイスティックを左に倒すと前の路線、右に倒すと次の路線に切り替わります。デーモンを停止すると消灯します。

発車30分前から、1分以上は残りの分を表示し、60秒未満は秒のカウントダウンに切り替えます。数字は1桁のとき中央に4×5、2桁のときは3×5を2つ並べます。数字とバーの間は1行空けます。最下段8マスのバーは、分表示では1分、秒表示では1秒かけて、左右の端から中央へ1組ずつ消灯します。
秒表示は約60 Hz、それ以外の表示は約20 Hzで計算し、Sense HATには色や明るさが変わったフレームを送ります。実機の全体の減光は Sense HAT の標準の低輝度モードで行います。分表示では数字を常時点灯し、点灯しているバーの左右端1マスずつを0.5秒ずつ点灯・消灯します。秒表示では数字だけが0.5秒ずつ点灯・消灯し、バーは残り時間に合わせて短くなります。

起動時に自動実行するには、プロジェクトを `/opt/departure-sensehat-pi` に置き、同梱の systemd テンプレートを使います。以下は Pi でアプリを実行するアカウントで操作してください。ユニット名にそのアカウントが入り、`input`、`video`、`i2c` グループで実行します。そのアカウントから時刻表を読み取れるようにしてください。配置先や Node.js のパスが異なる場合は `WorkingDirectory` と `ExecStart` を調整します。異常終了時は systemd が再起動します。

```sh
sudo install -m 0644 deploy/departure-sensehat@.service /etc/systemd/system/departure-sensehat@.service
sudo systemctl daemon-reload
departure_unit=$(systemd-escape --template=departure-sensehat@.service "$(id -un)")
sudo systemctl enable --now "$departure_unit"
journalctl -u "$departure_unit" -f
```

GitHub の更新を Pi に反映するときは、Pi 上のプロジェクトのディレクトリで `git pull --ff-only` を実行し、`sudo systemctl restart "$departure_unit"` でサービスを再起動します。

### GitHub の push で Pi を自動更新する

GitHub の push Webhook を受け取ると、Pi が origin から配信ブランチの最新版を取り込みます。受信サービスは署名とリポジトリ、ブランチを照合します。更新後は表示サービスの起動を確認し、失敗した場合は直前の版へ戻します。Pi の起動時にも配信ブランチを一度確認します。

1. 配信先のリポジトリ名とブランチを、Pi の /etc/default/departure-sensehat-update に設定します。例は DEPARTURE_REPOSITORY=owner/repository と DEPARTURE_UPDATE_REF=refs/heads/main です。
2. Webhook 専用の秘密鍵を生成し、Pi の /etc/departure-sensehat/github-webhook-secret に root だけが読める権限で保存します。同じ鍵を GitHub の Webhook 設定に登録します。
3. 表示サービスと同じユーザーで下記を実行します。このユーザーは origin を読み取れ、表示サービスのログを参照でき、パスワードなしで表示サービスを sudo で再起動できる必要があります。
4. Tailscale Funnel などで Pi の 127.0.0.1:8770 へ HTTPS を転送します。GitHub では、公開 URL の /github-webhook を JSON 形式の push Webhook として登録します。

~~~sh
sudo install -D -m 0755 deploy/update.sh /usr/local/lib/departure-sensehat-pi/update.sh
sudo install -D -m 0644 deploy/webhook.mjs /usr/local/lib/departure-sensehat-pi/webhook.mjs
sudo install -m 0644 deploy/departure-sensehat-webhook@.service deploy/departure-sensehat-update@.service deploy/departure-sensehat-update@.path /etc/systemd/system/
sudo systemctl daemon-reload
webhook=$(systemd-escape --template=departure-sensehat-webhook@.service "$(id -un)")
update=$(systemd-escape --template=departure-sensehat-update@.service "$(id -un)")
watch=$(systemd-escape --template=departure-sensehat-update@.path "$(id -un)")
sudo systemctl enable --now "$webhook" "$watch"
sudo systemctl enable "$update"
~~~
