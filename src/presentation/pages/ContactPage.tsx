import { InterfaceIcon } from '../components/common/InterfaceIcon';
import { MessageCircle } from 'lucide-react';
import { InstitutionalHeader } from '../components/InstitutionalHeader';
// Presentation Page - Contact
// Public page for contacting the church

import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useSettings } from '../contexts/SettingsContext';
import { collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '@/config/firebase';
import { loggingService } from '@modules/shared-kernel/logging/infrastructure/services/LoggingService';
import { useAuth } from '../contexts/AuthContext';
import { applyPhoneMask } from '../../utils/inputMasks';

interface ContactForm {
  name: string;
  email: string;
  phone: string;
  subject: string;
  message: string;
}

const initialForm: ContactForm = {
  name: '',
  email: '',
  phone: '',
  subject: '',
  message: ''
};

export const ContactPage: React.FC = () => {
  const { settings } = useSettings();
  const { currentUser } = useAuth();
  const _churchName = settings?.churchName || 'Nossa Igreja';
  const [form, setForm] = useState<ContactForm>(initialForm);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState('');

  const handleChange = (field: keyof ContactForm, value: string) => {
    if (field === 'phone') {
      value = applyPhoneMask(value);
    }
    setForm(prev => ({ ...prev, [field]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!form.name.trim() || !form.email.trim() || !form.message.trim()) {
      setError('Por favor, preencha os campos obrigatórios.');
      return;
    }

    setSubmitting(true);
    try {
      await addDoc(collection(db, 'contactMessages'), {
        ...form,
        status: 'unread',
        createdAt: serverTimestamp()
      });

      // Log successful contact message
      await loggingService.logUserAction('Contact message sent', `From: "${form.name}"`, currentUser as any);

      setSubmitted(true);
      setForm(initialForm);
    } catch (err) {
      console.error('Error submitting contact form:', err);
      setError('Erro ao enviar mensagem. Tente novamente.');
    } finally {
      setSubmitting(false);
    }
  };

  if (submitted) {
    return (
      <div className="min-h-screen surface-soft flex items-center justify-center px-6">
        <div className="max-w-md w-full bg-white rounded-2xl shadow-xl p-8 text-center">
          <div className="text-6xl mb-6"><InterfaceIcon name="mail" /></div>
          <h2 className="text-2xl font-bold text-gray-900 mb-4">
            Mensagem Enviada!
          </h2>
          <p className="text-gray-600 mb-8">
            Recebemos sua mensagem e responderemos em breve.
            Obrigado pelo contato!
          </p>
          <div className="flex flex-col gap-3">
            <button
              onClick={() => setSubmitted(false)}
              className="bg-blue-600 text-white px-6 py-3 rounded-full font-semibold hover:bg-blue-700 transition-colors"
            >
              Enviar Outra Mensagem
            </button>
            <Link
              to="/"
              className="text-gray-600 hover:text-gray-900 font-medium"
            >
              Voltar ao Início
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="institutional-screen screen-shell">
      <InstitutionalHeader title="Fale Conosco" subtitle="Estamos aqui para você. Entre em contato conosco!" icon={MessageCircle} />

      {/* Content Section */}
      <section className="py-16 md:py-20 bg-white">
        <div className="container mx-auto px-6">
          <div className="max-w-5xl mx-auto">
            <div className="grid md:grid-cols-3 gap-8">
              {/* Contact Info */}
              <div className="space-y-6">
                <h2 className="text-2xl font-bold text-gray-900 mb-6">
                  Informações
                </h2>

                {settings?.churchAddress && (
                  <div className="flex items-start gap-4">
                    <div className="text-2xl"><InterfaceIcon name="mapPin" /></div>
                    <div>
                      <h3 className="font-semibold text-gray-900">Endereço</h3>
                      <p className="text-gray-600 whitespace-pre-line">{settings.churchAddress}</p>
                    </div>
                  </div>
                )}

                {settings?.churchPhone && (
                  <div className="flex items-start gap-4">
                    <div className="text-2xl"><InterfaceIcon name="phone" /></div>
                    <div>
                      <h3 className="font-semibold text-gray-900">Telefone</h3>
                      <p className="text-gray-600">{settings.churchPhone}</p>
                    </div>
                  </div>
                )}

                {settings?.churchEmail && (
                  <div className="flex items-start gap-4">
                    <div className="text-2xl"><InterfaceIcon name="mail" /></div>
                    <div>
                      <h3 className="font-semibold text-gray-900">E-mail</h3>
                      <a
                        href={`mailto:${settings.churchEmail}`}
                        className="text-blue-600 hover:text-blue-700"
                      >
                        {settings.churchEmail}
                      </a>
                    </div>
                  </div>
                )}

                {settings?.churchWebsite && (
                  <div className="flex items-start gap-4">
                    <div className="text-2xl"><InterfaceIcon name="globe" /></div>
                    <div>
                      <h3 className="font-semibold text-gray-900">Website</h3>
                      <a
                        href={settings.churchWebsite}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-blue-600 hover:text-blue-700"
                      >
                        {settings.churchWebsite.replace(/^https?:\/\//, '')}
                      </a>
                    </div>
                  </div>
                )}

                {settings?.whatsappNumber && (
                  <div className="flex items-start gap-4">
                    <div className="text-2xl"><InterfaceIcon name="messageCircle" /></div>
                    <div className="flex-1">
                      <h3 className="font-semibold text-gray-900 mb-2">WhatsApp</h3>
                      <a
                        href={`https://wa.me/${settings.whatsappNumber}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 bg-green-600 text-white px-4 py-2 rounded-full font-medium hover:bg-green-700 transition-colors text-sm"
                      >
                        <span>Conversar no WhatsApp</span>
                        <span>→</span>
                      </a>
                    </div>
                  </div>
                )}

                {/* If no contact info is configured */}
                {!settings?.churchAddress && !settings?.churchPhone && !settings?.churchEmail && !settings?.whatsappNumber && (
                  <p className="text-gray-500 italic">
                    As informações de contato serão exibidas aqui quando configuradas.
                  </p>
                )}
              </div>

              {/* Contact Form */}
              <div className="md:col-span-2">
                <div className="bg-gray-50 rounded-2xl p-8">
                  <h2 className="text-2xl font-bold text-gray-900 mb-6">
                    Envie sua Mensagem
                  </h2>

                  <form onSubmit={handleSubmit} className="space-y-5">
                    {error && (
                      <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg">
                        {error}
                      </div>
                    )}

                    <div className="grid md:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          Nome *
                        </label>
                        <input
                          type="text"
                          value={form.name}
                          onChange={(e) => handleChange('name', e.target.value)}
                          className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 bg-white"
                          placeholder="Seu nome"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          E-mail *
                        </label>
                        <input
                          type="email"
                          value={form.email}
                          onChange={(e) => handleChange('email', e.target.value)}
                          className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 bg-white"
                          placeholder="seu@email.com"
                        />
                      </div>
                    </div>

                    <div className="grid md:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          Telefone
                        </label>
                        <input
                          type="tel"
                          value={form.phone}
                          onChange={(e) => handleChange('phone', e.target.value)}
                          className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 bg-white"
                          placeholder="(00) 00000-0000"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          Assunto
                        </label>
                        <input
                          type="text"
                          value={form.subject}
                          onChange={(e) => handleChange('subject', e.target.value)}
                          className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 bg-white"
                          placeholder="Sobre o que deseja falar?"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Mensagem *
                      </label>
                      <textarea
                        value={form.message}
                        onChange={(e) => handleChange('message', e.target.value)}
                        rows={5}
                        className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 bg-white"
                        placeholder="Escreva sua mensagem aqui..."
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={submitting}
                      className="w-full bg-blue-600 text-white px-8 py-4 rounded-full font-semibold hover:bg-blue-700 transition-all shadow-lg hover:shadow-xl disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {submitting ? 'Enviando...' : 'Enviar Mensagem'}
                    </button>
                  </form>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Back Button */}
      <section className="py-12 bg-gray-50">
        <div className="container mx-auto px-6 text-center">
          <Link
            to="/"
            className="inline-block bg-white text-gray-700 px-8 py-4 rounded-full font-semibold hover:bg-gray-100 transition-all shadow-md"
          >
            Voltar ao Início
          </Link>
        </div>
      </section>
    </div>
  );
};

export default ContactPage;
