CREATE POLICY "nf_pdfs_own_select" ON storage.objects FOR SELECT TO authenticated USING (bucket_id = 'nf-pdfs' AND (storage.foldername(name))[1] = auth.uid()::text);
CREATE POLICY "nf_pdfs_own_insert" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'nf-pdfs' AND (storage.foldername(name))[1] = auth.uid()::text);
CREATE POLICY "nf_pdfs_own_delete" ON storage.objects FOR DELETE TO authenticated USING (bucket_id = 'nf-pdfs' AND (storage.foldername(name))[1] = auth.uid()::text);
