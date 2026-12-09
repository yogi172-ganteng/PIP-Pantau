import { useEffect, useRef, useState } from 'react';
import { applyStageToggle } from '../pip/schema';
import { Taruna, TarunaFormInput } from '../pip/types';

/**
 * State form detail taruna: diisi dari props hanya saat baris berubah,
 * agar refetch realtime tidak menghapus ketikan yang belum disimpan.
 */
export function useTarunaForm(taruna: Taruna | null, canEdit: boolean) {
  const [form, setForm] = useState<TarunaFormInput | null>(null);
  const [errorMsg, setErrorMsg] = useState('');

  const formForIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!taruna) {
      formForIdRef.current = null;
      setForm(null);
      setErrorMsg('');
      return;
    }
    if (formForIdRef.current === taruna.id) return;
    formForIdRef.current = taruna.id;
    setForm({
      nama: taruna.nama,
      nisn: taruna.nisn,
      kelas: taruna.kelas,
      waliKelas: taruna.waliKelas,
      jurusan: taruna.jurusan,
      tahap: taruna.tahap,
      nominal: taruna.nominal,
      rekeningAktif: taruna.rekeningAktif,
      noRekening: taruna.noRekening,
      tanggalAktivasi: taruna.tanggalAktivasi,
      danaMasuk: taruna.danaMasuk,
      tanggalDanaMasuk: taruna.tanggalDanaMasuk,
      danaDitarik: taruna.danaDitarik,
      tanggalTarik: taruna.tanggalTarik,
      kanalPencairan: taruna.kanalPencairan,
      checkedDocs: [...taruna.checkedDocs],
      catatan: taruna.catatan,
    });
    setErrorMsg('');
  }, [taruna]);

  function toggleStage(field: 'rekeningAktif' | 'danaMasuk' | 'danaDitarik') {
    if (!canEdit || !form) return;
    const next = applyStageToggle(
      {
        rekeningAktif: Boolean(form.rekeningAktif),
        danaMasuk: Boolean(form.danaMasuk),
        danaDitarik: Boolean(form.danaDitarik),
      },
      field,
      !form[field],
    );
    setForm({ ...form, ...next });
  }

  function toggleDoc(docId: string) {
    if (!canEdit || !form) return;
    const current = form.checkedDocs ?? [];
    const next = current.includes(docId)
      ? current.filter((d) => d !== docId)
      : [...current, docId];
    setForm({ ...form, checkedDocs: next });
  }

  return { form, setForm, errorMsg, setErrorMsg, toggleStage, toggleDoc };
}
