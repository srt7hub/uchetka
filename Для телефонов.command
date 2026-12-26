#!/bin/zsh
cd "${0:A:h}"
for nic in en0 en1; do
  addr=$(/usr/sbin/ipconfig getifaddr "$nic")
  if [[ "$addr" == 192.168.* || "$addr" == 10.* || "$addr" == 172.(1[6-9]|2[0-9]|3[01]).* ]]; then
    echo "Ссылка для партнёров в вашей доверенной сети Wi-Fi. Оставьте это окно открытым."
    OPEN=1 SALES_HOST="$addr" /usr/bin/env python3 server.py
    exit $?
  fi
done
echo "Не найден локальный адрес. Подключите Mac к домашней сети Wi-Fi."
